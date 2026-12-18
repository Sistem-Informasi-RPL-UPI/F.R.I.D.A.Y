<?php

use App\Models\User;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Identity\Models\Organization;
use App\Modules\Identity\Models\UniversityDomain;
use App\Modules\MataKuliah\Models\MataKuliah;
use Illuminate\Auth\Notifications\ResetPassword as ResetPasswordNotification;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

it('rejects auth session mutations outside an allowed SPA origin', function (): void {
    $this->postJson('/api/v1/auth/login', [
        'email' => 'user@upi.edu',
        'password' => 'secret123',
    ])
        ->assertStatus(400)
        ->assertJsonPath('code', 'invalid_request_context');
});

it('authenticates active users via Sanctum SPA session, regenerates session, and loads organization', function (): void {
    $user = User::factory()->create([
        'email' => 'bem@upi.edu',
        'password' => Hash::make('secret1234'),
        'role' => 'organization',
        'is_active' => true,
        'activated_at' => now(),
    ]);
    Organization::factory()->create([
        'user_id' => $user->id,
        'code' => 'BEM-RPL',
        'name' => 'BEM RPL UPI',
    ]);

    $response = $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/login', [
            'email' => 'BEM@upi.edu',
            'password' => 'secret1234',
        ]);

    $response->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data.role', 'organization')
        ->assertJsonPath('data.organization.code', 'BEM-RPL');

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.id', $user->id)
        ->assertJsonPath('data.organization.name', 'BEM RPL UPI');

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/logout')
        ->assertNoContent();

    $this->assertGuest('web');
});

it('distinguishes invalid credentials from structural validation errors and throttles brute force logins', function (): void {
    User::factory()->create([
        'email' => 'student@upi.edu',
        'password' => Hash::make('validpass123'),
        'role' => 'student',
        'is_active' => true,
        'email_verified_at' => now(),
        'activated_at' => now(),
    ]);

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/login', [
            'email' => 'not-an-email',
            'password' => 'secret123',
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'validation_failed');

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->withHeaders(['Origin' => 'http://localhost:5173'])
            ->postJson('/api/v1/auth/login', [
                'email' => 'student@upi.edu',
                'password' => 'wrong-password',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'invalid_credentials');
    }

    $throttled = $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/login', [
            'email' => 'student@upi.edu',
            'password' => 'wrong-password',
        ]);

    $throttled->assertStatus(429)
        ->assertJsonPath('code', 'too_many_requests');
    expect($throttled->headers->has('Retry-After'))->toBeTrue();
});

it('registers only students with an unclaimed course token and creates their approved PJ assignment', function (): void {
    Notification::fake();
    UniversityDomain::factory()->create(['domain' => 'student.example.edu', 'is_active' => true]);
    $this->withHeaders(['Origin' => 'http://localhost:5173']);

    $course = MataKuliah::query()->create([
        'prodi' => 'RPL',
        'kode' => 'REG-TOKEN',
        'nama' => 'Rekayasa Kebutuhan',
        'sks' => 3,
        'semester' => '5',
        'kelas' => '5A',
    ]);
    $secondCourse = MataKuliah::query()->create([
        'prodi' => 'RPL',
        'kode' => 'REG-TOKEN-2',
        'nama' => 'Arsitektur Perangkat Lunak',
        'sks' => 3,
        'semester' => '5',
        'kelas' => '5B',
    ]);

    // Email-only registration succeeds without requiring a course token
    $emailOnly = 'emailonly+activation@student.example.edu';
    $this->postJson('/api/v1/auth/register', ['email' => $emailOnly])
        ->assertAccepted()
        ->assertJsonPath('course', null);
    $emailOnlyStudent = User::query()->where('email', $emailOnly)->sole();
    expect($emailOnlyStudent->role)->toBe('student')
        ->and($emailOnlyStudent->activated_at)->toBeNull()
        ->and($emailOnlyStudent->pjAssignments()->count())->toBe(0);
    Notification::assertSentToTimes($emailOnlyStudent, ResetPasswordNotification::class, 1);

    // Invalid token is rejected without creating a user
    $this->postJson('/api/v1/auth/register', [
        'email' => 'student@student.example.edu',
        'token' => 'AAAAAAAA',
    ])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'invalid_course_token');
    expect(User::query()->where('email', 'student@student.example.edu')->exists())->toBeFalse();

    // Disallowed university domain is rejected even with valid token
    $this->postJson('/api/v1/auth/register', [
        'email' => 'outside@example.net',
        'token' => $course->pjmk_token,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'university_domain_not_allowed');
    expect(User::query()->where('email', 'outside@example.net')->exists())->toBeFalse();

    // Valid university email + valid token creates student account + immediate approved PJ assignment
    $this->postJson('/api/v1/auth/register', [
        'email' => 'STUDENT@student.example.edu',
        'token' => strtolower($course->pjmk_token),
        'role' => 'super_admin',
        'is_active' => false,
    ])
        ->assertAccepted()
        ->assertJsonPath('course.code', 'REG-TOKEN')
        ->assertJsonPath('course.class_name', '5A');

    $student = User::query()->where('email', 'student@student.example.edu')->sole();
    expect($student->role)->toBe('student')
        ->and($student->activated_at)->toBeNull()
        ->and($student->email_verified_at)->toBeNull()
        ->and($student->profile_completed_at)->toBeNull()
        ->and($student->activePjAssignment()->first()?->mata_kuliah_id)->toBe($course->id)
        ->and($student->activePjAssignment()->first()?->status)->toBe('approved');
    Notification::assertSentToTimes($student, ResetPasswordNotification::class, 1);

    // Idempotent retry by same unactivated student re-sends activation link without duplicating user/assignment
    $this->postJson('/api/v1/auth/register', [
        'email' => 'student@student.example.edu',
        'token' => $course->pjmk_token,
    ])
        ->assertAccepted()
        ->assertJsonPath('course.id', $course->id);
    expect($student->pjAssignments()->count())->toBe(1);

    // Second student (from another IP) attempting to register with the same claimed token gets 409 and no user is created
    $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.2'])
        ->postJson('/api/v1/auth/register', [
            'email' => 'other@student.example.edu',
            'token' => $course->pjmk_token,
        ])
        ->assertConflict()
        ->assertJsonPath('code', 'requirement_already_assigned');
    expect(User::query()->where('email', 'other@student.example.edu')->exists())->toBeFalse();

    // Activated student cannot re-register via /register even with another course token
    $student->forceFill(['activated_at' => now(), 'email_verified_at' => now()])->save();
    $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.3'])
        ->postJson('/api/v1/auth/register', [
            'email' => 'student@student.example.edu',
            'token' => $secondCourse->pjmk_token,
        ])
        ->assertConflict()
        ->assertJsonPath('code', 'email_already_registered');

    // Soft-deleting the PJ frees the email and course token for a new account
    $student->delete();
    $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.4'])
        ->postJson('/api/v1/auth/register', [
            'email' => $student->email,
            'token' => $course->pjmk_token,
        ])->assertAccepted();
    $replacement = User::query()->where('email', $student->email)->sole();
    expect($replacement->id)->not->toBe($student->id)
        ->and($replacement->activePjAssignment()->first()?->mata_kuliah_id)->toBe($course->id);

    $activation = Notification::sent($emailOnlyStudent, ResetPasswordNotification::class)->sole();
    $activationUrl = $activation->toMail($emailOnlyStudent)->actionUrl;
    parse_str((string) parse_url($activationUrl, PHP_URL_QUERY), $linkParams);

    $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.5'])
        ->postJson('/api/v1/auth/reset-password', [
            ...$linkParams,
            'password' => 'newpass123',
            'password_confirmation' => 'newpass123',
        ])->assertOk();

    expect($emailOnlyStudent->fresh()->canUseAccount())->toBeTrue();
});

it('assigns a verified student to the class token before a schedule exists', function (): void {
    $rpl = StudyProgram::query()->firstOrCreate(
        ['code' => 'RPL'],
        ['name' => 'Rekayasa Perangkat Lunak', 'degree' => 'S1'],
    );
    $student = User::factory()->create([
        'role' => 'student',
        'study_program_id' => $rpl->id,
        'semester' => 5,
    ]);
    $class = MataKuliah::query()->create([
        'prodi' => 'RPL',
        'kode' => 'TOKEN-TEST',
        'nama' => 'Mata Kuliah Uji Token',
        'sks' => 3,
        'semester' => '5',
        'kelas' => '3A',
    ]);
    $claimEndpoint = '/api/v1/pj/claim-token';
    $scheduleEndpoint = '/api/v1/pj/claimed-course-schedule';

    $this->postJson($claimEndpoint, ['token' => $class->pjmk_token])->assertUnauthorized();
    $this->actingAs($student)->postJson($claimEndpoint, ['token' => 'AAAAAAAA'])
        ->assertUnprocessable()->assertJsonPath('code', 'invalid_course_token');
    $claim = $this->postJson($claimEndpoint, ['token' => strtolower($class->pjmk_token)])
        ->assertCreated()
        ->assertJsonPath('data.status', 'approved')
        ->assertJsonPath('data.mata_kuliah.class_name', '3A')
        ->assertJsonPath('data.schedule_requirement', null);
    $this->postJson($claimEndpoint, ['token' => $class->pjmk_token])
        ->assertOk()->assertJsonPath('data.id', $claim->json('data.id'));
    $this->getJson('/api/v1/auth/me')->assertOk()
        ->assertJsonPath('data.active_pj_assignment.mata_kuliah_id', $class->id)
        ->assertJsonPath('data.active_pj_assignment.prodi', 'RPL')
        ->assertJsonPath('data.active_pj_assignment.sks', $class->sks)
        ->assertJsonPath('data.active_pj_assignment.semester', $class->semester)
        ->assertJsonCount(1, 'data.active_pj_assignments');

    $secondClass = MataKuliah::query()->create([
        'prodi' => 'RPL',
        'kode' => 'TOKEN-TEST-2',
        'nama' => 'Mata Kuliah Uji Multi PJ',
        'sks' => 2,
        'semester' => '5',
        'kelas' => '3B',
    ]);
    $secondClaim = $this->actingAs($student)->postJson($claimEndpoint, ['token' => $secondClass->pjmk_token])
        ->assertCreated()
        ->assertJsonPath('data.mata_kuliah.id', $secondClass->id);
    $this->getJson('/api/v1/auth/me')->assertOk()
        ->assertJsonCount(2, 'data.active_pj_assignments');
    $this->getJson($scheduleEndpoint)->assertExactJson(['data' => []]);

    $class->segments()->create(['hari' => 'SENIN', 'ruangan_id' => 1, 'pos_awal' => 1, 'panjang' => 2]);
    $this->getJson($scheduleEndpoint)->assertOk()
        ->assertJsonPath('data.0.day', 'SENIN')
        ->assertJsonPath('data.0.roomKode', 'B2.002')
        ->assertJsonPath('data.0.roomLabel', 'Ruang Kelas')
        ->assertJsonPath('data.0.gedung', 'Gedung B');
    $this->getJson('/api/v1/mata-kuliah')->assertOk()->assertDontSee($class->pjmk_token);
    $this->getJson('/api/v1/jadwal')->assertOk()->assertDontSee($class->pjmk_token);

    $otherStudent = User::factory()->create([
        'role' => 'student',
        'study_program_id' => $rpl->id,
        'semester' => 5,
    ]);
    $this->actingAs($otherStudent)->postJson($claimEndpoint, ['token' => $class->pjmk_token])
        ->assertConflict()->assertJsonPath('code', 'requirement_already_assigned');
    $this->getJson($scheduleEndpoint)->assertExactJson(['data' => []]);

    $admin = User::factory()->create(['role' => 'super_admin']);
    $this->actingAs($admin)->getJson('/api/v1/mata-kuliah')->assertOk()->assertSee($class->pjmk_token);

    $firstAssignmentId = $claim->json('data.id');
    $secondAssignmentId = $secondClaim->json('data.id');
    $releaseOwn = "/api/v1/pj/assignments/{$firstAssignmentId}";
    $releaseAsAdmin = "/api/v1/admin/pj-assignments/{$secondAssignmentId}";

    $this->actingAs($otherStudent)->deleteJson($releaseOwn)->assertNotFound();
    $this->deleteJson($releaseAsAdmin)->assertForbidden();
    $this->actingAs($student)->deleteJson($releaseOwn)->assertNoContent();
    $this->deleteJson($releaseOwn)->assertNotFound();
    $this->getJson('/api/v1/auth/me')->assertOk()
        ->assertJsonCount(1, 'data.active_pj_assignments')
        ->assertJsonPath('data.active_pj_assignments.0.id', $secondAssignmentId);
    $this->getJson($scheduleEndpoint)->assertExactJson(['data' => []]);

    $this->actingAs($admin)->deleteJson($releaseAsAdmin)->assertNoContent();
    $this->actingAs($student)->getJson('/api/v1/auth/me')->assertOk()
        ->assertJsonCount(0, 'data.active_pj_assignments')
        ->assertJsonPath('data.active_pj_assignment', null);

    $this->actingAs($otherStudent)->postJson($claimEndpoint, ['token' => $class->pjmk_token])
        ->assertCreated()
        ->assertJsonPath('data.mata_kuliah.id', $class->id);
    $this->postJson($claimEndpoint, ['token' => $secondClass->pjmk_token])
        ->assertCreated()
        ->assertJsonPath('data.mata_kuliah.id', $secondClass->id);
});

it('activates invited PJ Mata Kuliah accounts via a single password setup email', function (): void {
    Notification::fake();
    UniversityDomain::factory()->create([
        'domain' => 'upi.edu',
        'is_active' => true,
    ]);
    $superAdmin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);

    // Disallowed university domain is rejected
    $this->actingAs($superAdmin)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/users', [
            'name' => 'Outside User',
            'email' => 'user@gmail.com',
            'role' => 'student',
            'nim_nip' => '2301001',
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'university_domain_not_allowed');

    // Valid invite-only creates unactivated student with null profile_completed_at and sends only 1 password setup email
    $invited = $this->actingAs($superAdmin)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/users', [
            'email' => 'ALYA@upi.edu',
            'role' => 'student',
        ])
        ->assertCreated();

    $student = User::query()->where('email', 'alya@upi.edu')->firstOrFail();
    expect($student->role)->toBe('student');
    expect($student->nim_nip)->toBeNull();
    expect($student->email_verified_at)->toBeNull();
    expect($student->activated_at)->toBeNull();
    expect($student->profile_completed_at)->toBeNull();
    Notification::assertNotSentTo($student, VerifyEmail::class);

    $resetToken = null;
    Notification::assertSentTo($student, ResetPasswordNotification::class, function (ResetPasswordNotification $notification) use (&$resetToken): bool {
        $resetToken = $notification->token;

        return true;
    });

    // Invited student cannot log in before setting password
    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/login', [
            'email' => 'alya@upi.edu',
            'password' => 'secret1234',
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'invalid_credentials');

    // Admin can resend activation link while account is still unactivated
    $this->actingAs($superAdmin)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson("/api/v1/auth/users/{$student->id}/resend-invite")
        ->assertOk()
        ->assertJsonPath('code', 'invite_resent');

    Notification::assertSentTo($student, ResetPasswordNotification::class, function (ResetPasswordNotification $notification) use (&$resetToken): bool {
        $resetToken = $notification->token;

        return true;
    });

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => 'ALYA@upi.edu',
            'password' => 'secret1234',
            'password_confirmation' => 'different1234',
        ])
        ->assertUnprocessable()
        ->assertJsonPath('errors.password_confirmation.0', 'Konfirmasi kata sandi tidak sama.');

    // Setting password verifies email and activates account in one step
    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => 'ALYA@upi.edu',
            'password' => 'secret1234',
            'password_confirmation' => 'secret1234',
        ])
        ->assertOk()
        ->assertJsonPath('code', 'password_reset');

    $student->refresh();
    expect($student->hasVerifiedEmail())->toBeTrue();
    expect($student->activated_at)->not->toBeNull();
    expect($student->profile_completed_at)->toBeNull();
    $invited->assertJsonPath('data.email', 'alya@upi.edu');
    $invited->assertJsonPath('data.profile_completed_at', null);

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/login', [
            'email' => 'alya@upi.edu',
            'password' => 'secret1234',
        ])
        ->assertOk()
        ->assertJsonPath('data.role', 'student')
        ->assertJsonPath('data.profile_completed_at', null);

    // Completing profile on first login requires all biodata fields and avatar for student
    Storage::fake('public');
    $studyProgram = StudyProgram::query()->create([
        'code' => 'RPL-INV',
        'name' => 'Rekayasa Perangkat Lunak',
        'degree' => 'S1',
    ]);

    $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->patchJson('/api/v1/auth/profile', [
            'name' => 'Alya Mahasiswa',
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonValidationErrors([
            'nim_nip',
            'study_program_id',
            'semester',
            'gender',
            'birth_date',
            'phone',
            'address',
            'avatar',
        ]);

    $completed = $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            'name' => 'Alya Mahasiswa',
            'nim_nip' => '2301099',
            'study_program_id' => $studyProgram->id,
            'semester' => 5,
            'gender' => 'P',
            'birth_date' => '2004-08-17',
            'phone' => '081234567890',
            'address' => 'Jl. Cibiru No. 10',
            'avatar' => UploadedFile::fake()->image('alya-avatar.png', 200, 200)->size(200),
        ], ['Accept' => 'application/json'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Alya Mahasiswa')
        ->assertJsonPath('data.nim_nip', '2301099')
        ->assertJsonPath('data.study_program.id', $studyProgram->id)
        ->assertJsonPath('data.semester', 5);

    expect($completed->json('data.profile_completed_at'))->not->toBeNull();
});

it('supports forgot password, reset password, and change password with session invalidation', function (): void {
    Notification::fake();

    $user = User::factory()->create([
        'email' => 'sarpras@upi.edu',
        'password' => Hash::make('oldpass123'),
        'role' => 'sarpras',
        'is_active' => true,
        'activated_at' => null,
    ]);

    DB::table('sessions')->insert([
        'id' => 'stale-session-1',
        'user_id' => $user->id,
        'ip_address' => '127.0.0.1',
        'user_agent' => 'pest-test',
        'payload' => 'a:0:{}',
        'last_activity' => time(),
    ]);

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/forgot-password', ['email' => 'SARPRAS@upi.edu'])
        ->assertStatus(202)
        ->assertJsonPath('code', 'password_reset_requested');

    $resetToken = null;
    Notification::assertSentTo($user, ResetPasswordNotification::class, function (ResetPasswordNotification $notification) use (&$resetToken): bool {
        $resetToken = $notification->token;

        return true;
    });

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => 'SARPRAS@upi.edu',
            'password' => 'newpass123',
            'password_confirmation' => 'newpass123',
        ])
        ->assertOk()
        ->assertJsonPath('code', 'password_reset');

    expect($user->fresh()->activated_at)->not->toBeNull();
    expect(Hash::check('newpass123', $user->fresh()->password))->toBeTrue();
    $this->assertDatabaseMissing('sessions', ['id' => 'stale-session-1']);

    DB::table('sessions')->insert([
        'id' => 'other-device-session',
        'user_id' => $user->id,
        'ip_address' => '127.0.0.1',
        'user_agent' => 'other-browser',
        'payload' => 'a:0:{}',
        'last_activity' => time(),
    ]);

    $this->actingAs($user->fresh())
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/password/change', [
            'current_password' => 'wrongpass',
            'password' => 'updatedpass123',
            'password_confirmation' => 'updatedpass123',
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'invalid_current_password');

    $this->actingAs($user->fresh())
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/password/change', [
            'current_password' => 'newpass123',
            'password' => 'updatedpass123',
            'password_confirmation' => 'updatedpass123',
        ])
        ->assertNoContent();

    $this->assertDatabaseMissing('sessions', ['id' => 'other-device-session']);
});

it('rejects reset password and change password without at least 8 characters and 1 digit', function (): void {
    Notification::fake();

    $user = User::factory()->create([
        'email' => 'sarpras-rules@upi.edu',
        'password' => Hash::make('oldpass123'),
        'role' => 'sarpras',
        'is_active' => true,
        'activated_at' => now(),
    ]);

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/forgot-password', ['email' => 'sarpras-rules@upi.edu'])
        ->assertStatus(202);

    $resetToken = null;
    Notification::assertSentTo($user, ResetPasswordNotification::class, function (ResetPasswordNotification $notification) use (&$resetToken): bool {
        $resetToken = $notification->token;

        return true;
    });

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => 'sarpras-rules@upi.edu',
            'password' => 'abcdefgh',
            'password_confirmation' => 'abcdefgh',
        ])
        ->assertStatus(422)
        ->assertJsonPath('errors.password.0', 'Kata sandi harus mengandung minimal 1 angka.');

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => 'sarpras-rules@upi.edu',
            'password' => 'abc1234',
            'password_confirmation' => 'abc1234',
        ])
        ->assertStatus(422)
        ->assertJsonPath('errors.password.0', 'Kata sandi minimal 8 karakter.');

    $this->actingAs($user)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/password/change', [
            'current_password' => 'oldpass123',
            'password' => 'newpassword',
            'password_confirmation' => 'newpassword',
        ])
        ->assertStatus(422)
        ->assertJsonPath('errors.password.0', 'Kata sandi harus mengandung minimal 1 angka.');

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => 'sarpras-rules@upi.edu',
            'password' => 'newpass123!',
            'password_confirmation' => 'newpass123!',
        ])
        ->assertStatus(422)
        ->assertJsonPath('errors.password.0', 'Kata sandi hanya boleh mengandung huruf dan angka.');

    $this->actingAs($user)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/password/change', [
            'current_password' => 'oldpass123',
            'password' => 'updatedpass1!',
            'password_confirmation' => 'updatedpass1!',
        ])
        ->assertStatus(422)
        ->assertJsonPath('errors.password.0', 'Kata sandi hanya boleh mengandung huruf dan angka.');
});

it('blocks inactive accounts mid-session with account_inactive', function (): void {
    $inactive = User::factory()->create([
        'role' => 'student',
        'is_active' => false,
        'email_verified_at' => now(),
        'activated_at' => now(),
    ]);

    $this->actingAs($inactive)
        ->getJson('/api/v1/auth/me')
        ->assertStatus(403)
        ->assertJsonPath('code', 'account_inactive');
});

it('completes student biodata with direct avatar upload and serves media securely', function (): void {
    Storage::fake('public');

    $prodi = StudyProgram::query()->create([
        'code' => 'RPL-BIO',
        'name' => 'Rekayasa Perangkat Lunak',
        'degree' => 'S1',
    ]);

    $student = User::factory()->create([
        'name' => 'budi.pj',
        'email' => 'budi.pj@upi.edu',
        'role' => 'student',
        'nim_nip' => null,
        'profile_completed_at' => null,
    ]);

    $avatar = UploadedFile::fake()->image('avatar.png', 200, 200)->size(200);

    $response = $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            'name' => 'Budi Santoso',
            'nim_nip' => '2301088',
            'study_program_id' => $prodi->id,
            'semester' => 5,
            'gender' => 'L',
            'birth_date' => '2004-05-15',
            'phone' => '081234567890',
            'address' => 'Jl. Pendidikan No. 15, Cibiru',
            'avatar' => $avatar,
        ], ['Accept' => 'application/json']);

    $response->assertOk()
        ->assertJsonPath('data.name', 'Budi Santoso')
        ->assertJsonPath('data.nim_nip', '2301088')
        ->assertJsonPath('data.study_program.id', $prodi->id)
        ->assertJsonPath('data.semester', 5)
        ->assertJsonPath('data.gender', 'L')
        ->assertJsonPath('data.birth_date', '2004-05-15')
        ->assertJsonPath('data.address', 'Jl. Pendidikan No. 15, Cibiru');

    $avatarUrl = $response->json('data.avatar_url');
    expect($avatarUrl)->toBeString()
        ->and($avatarUrl)->toContain('/api/v1/auth/media/avatars/')
        ->and($response->json('data.profile_completed_at'))->not->toBeNull();

    $student->refresh();
    expect($student->avatar_path)->not->toBeNull();
    Storage::disk('public')->assertExists($student->avatar_path);

    $mediaPath = parse_url($avatarUrl, PHP_URL_PATH);
    $mediaResponse = $this->get($mediaPath);
    $mediaResponse->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');
    expect($mediaResponse->headers->get('Content-Type'))->toContain('image/png');

    $this->get('/api/v1/auth/media/avatars/00000000-0000-0000-0000-000000000000.png')
        ->assertNotFound();

    // Removing avatar deletes file and clears avatar_url
    $removed = $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->patchJson('/api/v1/auth/profile', [
            'remove_avatar' => true,
        ])
        ->assertOk();

    expect($removed->json('data.avatar_url'))->toBeNull();
    Storage::disk('public')->assertMissing($student->avatar_path);
});

it('uploads organization logo directly without URL input and rejects non-image uploads', function (): void {
    Storage::fake('public');

    $orgUser = User::factory()->create([
        'name' => 'Ketua HIMA',
        'email' => 'hima.upload@upi.edu',
        'role' => 'organization',
        'profile_completed_at' => null,
    ]);

    // Requires phone when organization completes initial profile
    $this->actingAs($orgUser)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            'name' => 'Ketua HIMA',
            'organization' => [
                'code' => 'HIMAUPLOAD',
                'name' => 'HIMA Upload Test',
            ],
        ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['phone']);

    $badFile = UploadedFile::fake()->create('evil.pdf', 100, 'application/pdf');
    $this->actingAs($orgUser)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            'name' => 'Ketua HIMA',
            'phone' => '081299988877',
            'avatar' => $badFile,
            'organization' => [
                'code' => 'HIMAUPLOAD',
                'name' => 'HIMA Upload Test',
            ],
        ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['avatar']);

    $logo = UploadedFile::fake()->image('logo.jpg', 300, 300)->size(200);
    $response = $this->actingAs($orgUser)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            'name' => 'Ketua HIMA RPL',
            'phone' => '081299988877',
            'organization' => [
                'code' => 'HIMAUPLOAD',
                'name' => 'HIMA Upload Test',
                'faculty' => 'Kampus Cibiru',
            ],
            'organization_logo' => $logo,
        ], ['Accept' => 'application/json']);

    $response->assertOk()
        ->assertJsonPath('data.organization.code', 'HIMAUPLOAD')
        ->assertJsonPath('data.organization.name', 'HIMA Upload Test');

    $logoUrl = $response->json('data.organization.logo_url');
    expect($logoUrl)->toBeString()
        ->and($logoUrl)->toContain('/api/v1/auth/media/organization-logos/');

    $orgUser->refresh()->load('organization');
    expect($orgUser->organization?->logo_path)->not->toBeNull();
    Storage::disk('public')->assertExists($orgUser->organization->logo_path);

    $mediaPath = parse_url($logoUrl, PHP_URL_PATH);
    $this->get($mediaPath)->assertOk();
});

it('rejects photo uploads smaller than 150 KB or larger than 1 MB', function (): void {
    Storage::fake('public');

    $orgUser = User::factory()->create([
        'name' => 'Ketua HIMA Size',
        'email' => 'hima.size@upi.edu',
        'role' => 'organization',
        'profile_completed_at' => null,
    ]);

    $basePayload = [
        'name' => 'Ketua HIMA Size',
        'phone' => '081299988877',
        'organization' => [
            'code' => 'HIMASIZE',
            'name' => 'HIMA Size Test',
        ],
    ];

    $this->actingAs($orgUser)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            ...$basePayload,
            'avatar' => UploadedFile::fake()->image('small-avatar.png', 200, 200)->size(100),
        ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonPath('errors.avatar.0', 'Ukuran foto profil minimal 150 KB.');

    $this->actingAs($orgUser)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            ...$basePayload,
            'avatar' => UploadedFile::fake()->image('large-avatar.png', 200, 200)->size(1025),
        ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonPath('errors.avatar.0', 'Ukuran foto profil maksimal 1 MB.');

    $this->actingAs($orgUser)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            ...$basePayload,
            'organization_logo' => UploadedFile::fake()->image('small-logo.png', 200, 200)->size(100),
        ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonPath('errors.organization_logo.0', 'Ukuran logo organisasi minimal 150 KB.');

    $this->actingAs($orgUser)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->post('/api/v1/auth/profile', [
            ...$basePayload,
            'organization_logo' => UploadedFile::fake()->image('large-logo.png', 200, 200)->size(1025),
        ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonPath('errors.organization_logo.0', 'Ukuran logo organisasi maksimal 1 MB.');
});

it('lists study programs only for authenticated users', function (): void {
    $this->getJson('/api/v1/auth/study-programs')->assertUnauthorized();

    $prodi = StudyProgram::query()->create([
        'code' => 'RPL-LIST',
        'name' => 'Rekayasa Perangkat Lunak',
        'degree' => 'S1',
    ]);

    $student = User::factory()->create(['role' => 'student']);

    $this->actingAs($student)
        ->getJson('/api/v1/auth/study-programs')
        ->assertOk()
        ->assertJsonFragment([
            'id' => $prodi->id,
            'code' => 'RPL-LIST',
            'name' => 'Rekayasa Perangkat Lunak',
        ]);
});

it('rejects course token claim when student academic profile is incomplete or mismatches prodi and semester', function (): void {
    $rpl = StudyProgram::query()->firstOrCreate(
        ['code' => 'RPL'],
        ['name' => 'Rekayasa Perangkat Lunak', 'degree' => 'S1'],
    );
    $pgpaud = StudyProgram::query()->firstOrCreate(
        ['code' => 'PGPAUD'],
        ['name' => 'Pendidikan Guru PAUD', 'degree' => 'S1'],
    );

    $rplSem5Course = MataKuliah::query()->create([
        'prodi' => 'RPL',
        'kode' => 'RPL501',
        'nama' => 'Verifikasi Perangkat Lunak',
        'sks' => 3,
        'semester' => '5',
        'kelas' => '5A',
    ]);
    $rplSem3Course = MataKuliah::query()->create([
        'prodi' => 'RPL',
        'kode' => 'RPL301',
        'nama' => 'Basis Data',
        'sks' => 3,
        'semester' => '3',
        'kelas' => '3A',
    ]);
    $pgpaudSem5Course = MataKuliah::query()->create([
        'prodi' => 'PGPAUD',
        'kode' => 'PAUD501',
        'nama' => 'Perkembangan Anak',
        'sks' => 2,
        'semester' => '5',
        'kelas' => '5A',
    ]);
    $pgpaudSem1Course = MataKuliah::query()->create([
        'prodi' => 'PGPAUD',
        'kode' => 'PAUD101',
        'nama' => 'Landasan Pendidikan',
        'sks' => 2,
        'semester' => '1',
        'kelas' => '1A',
    ]);

    $incompleteStudent = User::factory()->create([
        'role' => 'student',
        'study_program_id' => $rpl->id,
        'semester' => null,
    ]);

    $this->actingAs($incompleteStudent)
        ->postJson('/api/v1/pj/claim-token', ['token' => $rplSem5Course->pjmk_token])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'student_academic_profile_incomplete');

    $rplStudent = User::factory()->create([
        'role' => 'student',
        'study_program_id' => $rpl->id,
        'semester' => 5,
    ]);

    $prodiMismatchResponse = $this->actingAs($rplStudent)
        ->postJson('/api/v1/pj/claim-token', ['token' => $pgpaudSem5Course->pjmk_token])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'course_prodi_mismatch')
        ->assertJsonPath('message', 'Token ini bukan berasal dari Program Studi yang Anda pilih (RPL).');
    expect($prodiMismatchResponse->json('message'))->not->toContain('PGPAUD');

    $this->actingAs($rplStudent)
        ->postJson('/api/v1/pj/claim-token', ['token' => $rplSem3Course->pjmk_token])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'course_semester_mismatch')
        ->assertJsonPath('message', 'Token ini bukan untuk Semester yang Anda pilih (Semester 5).');

    $bothMismatchResponse = $this->actingAs($rplStudent)
        ->postJson('/api/v1/pj/claim-token', ['token' => $pgpaudSem1Course->pjmk_token])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'course_prodi_and_semester_mismatch');
    expect($bothMismatchResponse->json('message'))->not->toContain('PGPAUD');

    $this->actingAs($rplStudent)
        ->postJson('/api/v1/pj/claim-token', ['token' => $rplSem5Course->pjmk_token])
        ->assertCreated()
        ->assertJsonPath('data.status', 'approved');

    // Allow changing back when student has no approved assignment vs locked when approved
    expect($pgpaud->id)->not->toBe($rpl->id);
});

it('allows editing prodi and semester before claiming PJ and locks both once an approved PJ assignment exists', function (): void {
    $rpl = StudyProgram::query()->firstOrCreate(
        ['code' => 'RPL'],
        ['name' => 'Rekayasa Perangkat Lunak', 'degree' => 'S1'],
    );
    $pgpaud = StudyProgram::query()->firstOrCreate(
        ['code' => 'PGPAUD'],
        ['name' => 'Pendidikan Guru PAUD', 'degree' => 'S1'],
    );

    $student = User::factory()->create([
        'role' => 'student',
        'study_program_id' => $rpl->id,
        'semester' => 3,
    ]);

    $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->patchJson('/api/v1/auth/profile', [
            'name' => $student->name,
            'study_program_id' => $pgpaud->id,
            'semester' => 5,
        ])
        ->assertOk()
        ->assertJsonPath('data.study_program_id', $pgpaud->id)
        ->assertJsonPath('data.semester', 5);

    $course = MataKuliah::query()->create([
        'prodi' => 'PGPAUD',
        'kode' => 'PAUD502',
        'nama' => 'Kurikulum PAUD',
        'sks' => 2,
        'semester' => '5',
        'kelas' => '5B',
    ]);

    $this->actingAs($student)
        ->postJson('/api/v1/pj/claim-token', ['token' => $course->pjmk_token])
        ->assertCreated();

    // Changing prodi or semester is rejected once PJ assignment is approved
    $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->patchJson('/api/v1/auth/profile', [
            'name' => $student->name,
            'study_program_id' => $rpl->id,
            'semester' => 1,
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['study_program_id', 'semester']);

    // Submitting unchanged values or updating other profile fields succeeds
    $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->patchJson('/api/v1/auth/profile', [
            'name' => $student->name,
            'study_program_id' => $pgpaud->id,
            'semester' => 5,
            'phone' => '081234567899',
        ])
        ->assertOk()
        ->assertJsonPath('data.study_program_id', $pgpaud->id)
        ->assertJsonPath('data.semester', 5)
        ->assertJsonPath('data.phone', '081234567899');
});
