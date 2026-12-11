<?php

use App\Models\User;
use App\Modules\Identity\Models\Organization;
use App\Modules\Identity\Models\UniversityDomain;
use Illuminate\Auth\Notifications\ResetPassword as ResetPasswordNotification;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;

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

it('disables public student self-registration and activates invited PJ Mata Kuliah accounts via single password setup email', function (): void {
    Notification::fake();
    UniversityDomain::factory()->create([
        'domain' => 'upi.edu',
        'is_active' => true,
    ]);
    $superAdmin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);

    // Public self-registration endpoint is disabled (invite-only)
    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/register', [
            'name' => 'Outside User',
            'email' => 'user@upi.edu',
            'password' => 'secret1234',
            'password_confirmation' => 'secret1234',
        ])
        ->assertNotFound();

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

    // Completing profile on first login requires NIM for student
    $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->patchJson('/api/v1/auth/profile', [
            'name' => 'Alya Mahasiswa',
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'validation_failed');

    $completed = $this->actingAs($student)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->patchJson('/api/v1/auth/profile', [
            'name' => 'Alya Mahasiswa',
            'nim_nip' => '2301099',
            'phone' => '081234567890',
        ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Alya Mahasiswa')
        ->assertJsonPath('data.nim_nip', '2301099');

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
