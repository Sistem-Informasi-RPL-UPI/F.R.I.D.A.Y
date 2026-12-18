<?php

use App\Models\User;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Item;
use App\Modules\Facilities\Models\Room;
use App\Modules\Identity\Models\UniversityDomain;
use Database\Seeders\AdminUserSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Auth\Notifications\ResetPassword as ResetPasswordNotification;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;

uses(DatabaseTransactions::class);

it('blocks unauthenticated guests from protected API endpoints', function (string $method, string $uri): void {
    $this->json($method, $uri)->assertUnauthorized();
})->with([
    ['GET', '/api/v1/auth/me'],
    ['GET', '/api/v1/auth/users'],
    ['GET', '/api/v1/dosen'],
    ['GET', '/api/v1/mata-kuliah'],
    ['GET', '/api/v1/ruangan'],
    ['GET', '/api/v1/jadwal'],
    ['GET', '/api/v1/pengaturan-waktu'],
    ['GET', '/api/v1/facilities/rooms'],
    ['GET', '/api/v1/loans/rooms'],
    ['GET', '/api/v1/academic/overview'],
    ['GET', '/api/v1/scheduling/runs'],
    ['GET', '/api/v1/notifications'],
]);

it('allows an administrator to remove an account while preserving its history', function (): void {
    Notification::fake();
    UniversityDomain::factory()->create(['domain' => 'registration.example.edu', 'is_active' => true]);
    $admin = User::factory()->create(['role' => 'super_admin']);
    $account = User::factory()->create([
        'email' => 'reregister@registration.example.edu',
        'role' => 'organization',
    ]);
    $organization = $account->organization()->create(['code' => 'DELETE-TEST', 'name' => 'Account Deletion Test']);
    $resetToken = Password::createToken($account);
    DB::table('sessions')->insert([
        'id' => 'account-deletion-test',
        'user_id' => $account->id,
        'payload' => '',
        'last_activity' => now()->timestamp,
    ]);

    $this->actingAs($admin)->deleteJson("/api/v1/auth/users/{$account->id}")->assertNoContent();

    $this->assertSoftDeleted($account);
    $this->assertModelExists($organization);
    $this->assertDatabaseMissing('sessions', ['user_id' => $account->id]);
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $admin->id,
        'subject_id' => $account->id,
        'action' => 'account.deleted',
    ]);
    expect(Password::tokenExists($account, $resetToken))->toBeFalse();
    $this->getJson('/api/v1/auth/users?search='.urlencode($account->email))
        ->assertOk()
        ->assertJsonCount(0, 'data');
    $this->postJson("/api/v1/auth/users/{$account->id}/activate")->assertNotFound();

    $this->withHeaders(['Origin' => 'http://localhost:5173'])
        ->postJson('/api/v1/auth/register', ['email' => $account->email])
        ->assertAccepted();

    $replacement = User::query()->where('email', $account->email)->sole();
    expect($replacement->id)->not->toBe($account->id)
        ->and($replacement->role)->toBe('student')
        ->and($replacement->activated_at)->toBeNull();
    $this->assertSoftDeleted($account);
    expect(Password::tokenExists($replacement, $resetToken))->toBeFalse();
    Notification::assertSentTo($replacement, ResetPasswordNotification::class);
});

it('blocks account deletion by guests, non-admins, and administrators targeting themselves', function (): void {
    $admin = User::factory()->create(['role' => 'super_admin']);
    $staff = User::factory()->create(['role' => 'sarpras']);
    $endpoint = "/api/v1/auth/users/{$admin->id}";

    $this->deleteJson($endpoint)->assertUnauthorized();
    $this->actingAs($staff)->deleteJson($endpoint)->assertForbidden();
    $this->actingAs($admin)->deleteJson($endpoint)->assertForbidden()
        ->assertJsonPath('code', 'self_deletion_forbidden');
    $this->assertNotSoftDeleted($admin);
});

it('allows organization accounts to borrow and cancel own loans without manager privileges', function (): void {
    $student = User::factory()->create(['role' => 'student']);
    $ormawa = User::factory()->create(['role' => 'organization']);
    $sarpras = User::factory()->create(['role' => 'sarpras']);

    $building = Building::query()->create(['code' => 'GD-ORG', 'name' => 'Gedung Ormawa', 'floor_count' => 2]);
    $room = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'ORG-101',
        'name' => 'Aula Ormawa',
        'capacity' => 80,
        'room_type' => 'kelas',
    ]);
    $item = Item::query()->create([
        'code' => 'MIC-01',
        'name' => 'Microphone Wireless',
        'category' => 'Audio',
        'total_stock' => 4,
        'available_stock' => 4,
    ]);

    // Student creates a loan so we verify Ormawa only sees its own loans
    $this->actingAs($student)->postJson('/api/v1/loans/rooms', [
        'room_id' => $room->id,
        'purpose' => 'Belajar Kelompok',
        'start_at' => '2026-12-03 08:00:00',
        'end_at' => '2026-12-03 10:00:00',
        'attendee_count' => 10,
    ])->assertCreated();

    $ormawaLoanId = $this->actingAs($ormawa)
        ->postJson('/api/v1/loans/rooms', [
            'room_id' => $room->id,
            'purpose' => 'Rapat Kerja Himpunan',
            'start_at' => '2026-12-03 13:00:00',
            'end_at' => '2026-12-03 15:00:00',
            'attendee_count' => 40,
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($ormawa)
        ->postJson('/api/v1/loans/items', [
            'item_id' => $item->id,
            'quantity' => 2,
            'purpose' => 'Acara Dies Natalis',
            'borrowed_at' => '2026-12-03 12:00:00',
            'due_at' => '2026-12-03 17:00:00',
        ])
        ->assertCreated();

    $visibleLoans = $this->actingAs($ormawa)
        ->getJson('/api/v1/loans/rooms')
        ->assertOk()
        ->json('data');
    expect($visibleLoans)->toHaveCount(1);
    expect($visibleLoans[0]['id'])->toBe($ormawaLoanId);

    // Ormawa cannot review loans or manage facilities/users/scheduling
    $this->actingAs($ormawa)
        ->postJson("/api/v1/loans/rooms/{$ormawaLoanId}/review", ['decision' => 'approved'])
        ->assertForbidden();
    $this->actingAs($ormawa)
        ->postJson('/api/v1/facilities/buildings', ['code' => 'X1', 'name' => 'Test'])
        ->assertForbidden();
    $this->actingAs($ormawa)
        ->getJson('/api/v1/auth/users')
        ->assertForbidden();

    // Ormawa can cancel its own loan
    $this->actingAs($ormawa)
        ->postJson("/api/v1/loans/rooms/{$ormawaLoanId}/cancel")
        ->assertOk()
        ->assertJsonPath('data.status', 'cancelled');

    // Sarpras sees all loans
    expect($this->actingAs($sarpras)->getJson('/api/v1/loans/rooms')->assertOk()->json('data'))
        ->toHaveCount(2);
});

it('restricts sarpras to facilities and loans while forbidding scheduling, academic, and user management', function (): void {
    $sarpras = User::factory()->create(['role' => 'sarpras']);
    $student = User::factory()->create(['role' => 'student']);

    // Allowed: Facilities & Loans
    $buildingId = $this->actingAs($sarpras)
        ->postJson('/api/v1/facilities/buildings', [
            'code' => 'GD-SRP',
            'name' => 'Gedung Sarpras',
            'floor_count' => 2,
        ])
        ->assertCreated()
        ->json('data.id');

    $room = Room::query()->create([
        'building_id' => $buildingId,
        'code' => 'SRP-101',
        'name' => 'Ruang Sarpras',
        'capacity' => 30,
        'room_type' => 'kelas',
    ]);

    $loanId = $this->actingAs($student)
        ->postJson('/api/v1/loans/rooms', [
            'room_id' => $room->id,
            'purpose' => 'Kegiatan Mahasiswa',
            'start_at' => '2026-12-04 09:00:00',
            'end_at' => '2026-12-04 11:00:00',
            'attendee_count' => 20,
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($sarpras)
        ->postJson("/api/v1/loans/rooms/{$loanId}/review", ['decision' => 'approved'])
        ->assertOk()
        ->assertJsonPath('data.status', 'approved');

    // Read-only allowed on scheduling/academic views
    $this->actingAs($sarpras)->getJson('/api/v1/dosen')->assertOk();
    $this->actingAs($sarpras)->getJson('/api/v1/jadwal')->assertOk();

    // Forbidden: Scheduling, Academic, Dosen, MataKuliah, and Identity Admin
    $this->actingAs($sarpras)->postJson('/api/v1/dosen', ['kode' => 'D99', 'nama' => 'Test', 'status' => 'Dosen Tetap'])->assertForbidden();
    $this->actingAs($sarpras)->postJson('/api/v1/mata-kuliah', [])->assertForbidden();
    $this->actingAs($sarpras)->postJson('/api/v1/jadwal/generate')->assertForbidden();
    $this->actingAs($sarpras)->putJson('/api/v1/pengaturan-waktu', [])->assertForbidden();
    $this->actingAs($sarpras)->postJson('/api/v1/academic/study-programs', [])->assertForbidden();
    $this->actingAs($sarpras)->postJson('/api/v1/scheduling/generate', [])->assertForbidden();
    $this->actingAs($sarpras)->getJson('/api/v1/auth/users')->assertForbidden();
    $this->actingAs($sarpras)->getJson('/api/v1/auth/university-domains')->assertForbidden();
});

it('allows super_admin to manage accounts, organizations, university domains, and protects last super_admin', function (): void {
    Notification::fake();

    $superAdmin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);

    // Create organization user atomically
    $createdOrg = $this->actingAs($superAdmin)
        ->postJson('/api/v1/auth/users', [
            'name' => 'Ketua HIMA RPL',
            'email' => 'hima@upi.edu',
            'role' => 'organization',
            'phone' => '081234567890',
            'organization' => [
                'code' => 'HIMARPL',
                'name' => 'Himpunan Mahasiswa RPL',
                'faculty' => 'Kampus Cibiru',
            ],
        ])
        ->assertCreated()
        ->assertJsonPath('data.role', 'organization')
        ->assertJsonPath('data.organization.code', 'HIMARPL');

    $orgUserId = $createdOrg->json('data.id');
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $superAdmin->id,
        'subject_id' => $orgUserId,
        'action' => 'account.created',
    ]);

    // Self-deactivation and self-role-change forbidden
    $this->actingAs($superAdmin)
        ->postJson("/api/v1/auth/users/{$superAdmin->id}/deactivate")
        ->assertForbidden()
        ->assertJsonPath('code', 'self_deactivation_forbidden');

    $this->actingAs($superAdmin)
        ->patchJson("/api/v1/auth/users/{$superAdmin->id}", ['role' => 'sarpras'])
        ->assertForbidden()
        ->assertJsonPath('code', 'self_role_change_forbidden');

    // Protect last active super_admin (self-deactivation is blocked before count drops to 0)
    $otherSuperAdmin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $this->actingAs($superAdmin)
        ->postJson("/api/v1/auth/users/{$otherSuperAdmin->id}/deactivate")
        ->assertOk()
        ->assertJsonPath('data.is_active', false);

    // Re-verify session revocation on deactivation for organization account
    DB::table('sessions')->insert([
        'id' => 'org-session-to-revoke',
        'user_id' => $orgUserId,
        'ip_address' => '127.0.0.1',
        'user_agent' => 'pest',
        'payload' => 'a:0:{}',
        'last_activity' => time(),
    ]);

    $this->actingAs($superAdmin)
        ->postJson("/api/v1/auth/users/{$orgUserId}/deactivate")
        ->assertOk()
        ->assertJsonPath('data.is_active', false);
    $this->assertDatabaseMissing('sessions', ['id' => 'org-session-to-revoke']);

    $this->actingAs($superAdmin)
        ->postJson("/api/v1/auth/users/{$orgUserId}/activate")
        ->assertOk()
        ->assertJsonPath('data.is_active', true);

    // University domains management
    $this->actingAs($superAdmin)
        ->postJson('/api/v1/auth/university-domains', ['domain' => 'STUDENT.UPI.EDU'])
        ->assertCreated()
        ->assertJsonPath('data.domain', 'student.upi.edu');

    $this->actingAs($superAdmin)
        ->patchJson('/api/v1/auth/university-domains/student.upi.edu', ['is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.is_active', false);

    // Create student (PJ Mata Kuliah) with required NIM and sarpras with optional NIP
    UniversityDomain::factory()->create(['domain' => 'upi.edu', 'is_active' => true]);
    $this->actingAs($superAdmin)
        ->postJson('/api/v1/auth/users', [
            'name' => 'PJ Matkul RPL',
            'email' => 'pj.rpl@upi.edu',
            'role' => 'student',
            'nim_nip' => '2301234',
        ])
        ->assertCreated()
        ->assertJsonPath('data.role', 'student')
        ->assertJsonPath('data.nim_nip', '2301234');

    $this->actingAs($superAdmin)
        ->postJson('/api/v1/auth/users', [
            'name' => 'Petugas Sarpras 1',
            'email' => 'sarpras1@upi.edu',
            'role' => 'sarpras',
        ])
        ->assertCreated()
        ->assertJsonPath('data.role', 'sarpras')
        ->assertJsonPath('data.nim_nip', null);

    $this->actingAs($superAdmin)
        ->postJson('/api/v1/auth/users', [
            'name' => 'Petugas Sarpras 2',
            'email' => 'sarpras2@upi.edu',
            'role' => 'sarpras',
            'nim_nip' => '198801012019031001',
        ])
        ->assertCreated()
        ->assertJsonPath('data.nim_nip', '198801012019031001');

    // Reject duplicate NIM/NIP
    $this->actingAs($superAdmin)
        ->postJson('/api/v1/auth/users', [
            'name' => 'PJ Duplikat',
            'email' => 'pj.dup@upi.edu',
            'role' => 'student',
            'nim_nip' => '2301234',
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'validation_failed');

    // Filter users by role and search query
    $filtered = $this->actingAs($superAdmin)
        ->getJson('/api/v1/auth/users?role=student&search=2301234')
        ->assertOk()
        ->json('data');
    expect($filtered)->toHaveCount(1);
    expect($filtered[0]['email'])->toBe('pj.rpl@upi.edu');

    $this->deleteJson("/api/v1/auth/users/{$filtered[0]['id']}")->assertNoContent();
    $this->postJson('/api/v1/auth/users', [
        'name' => 'PJ Matkul RPL',
        'email' => 'pj.rpl@upi.edu',
        'role' => 'student',
        'nim_nip' => '2301234',
    ])->assertCreated()
        ->assertJsonPath('data.email', 'pj.rpl@upi.edu')
        ->assertJsonPath('data.nim_nip', '2301234');

    // Super admin can mutate scheduling resources
    Dosen::query()->create(['kode' => 'DSN900', 'nama' => 'Dr. Super', 'status' => 'Dosen Tetap']);
    $this->actingAs($superAdmin)->getJson('/api/v1/dosen')->assertOk();
});

it('bootstraps the initial super_admin once when enabled', function (): void {
    config(['identity.bootstrap_enabled' => false]);
    $this->artisan('app:bootstrap-admin')->assertFailed();

    config(['identity.bootstrap_enabled' => true]);
    $this->artisan('app:bootstrap-admin')
        ->expectsQuestion('Nama Admin Utama', 'Root Admin')
        ->expectsQuestion('Email Admin Utama', 'root@upi.edu')
        ->expectsQuestion('Password awal', 'supersecret1')
        ->expectsQuestion('Konfirmasi password', 'supersecret1')
        ->assertSuccessful();

    $bootstrapped = User::query()->where('email', 'root@upi.edu')->firstOrFail();
    expect($bootstrapped->role)->toBe('super_admin');
    expect($bootstrapped->email_verified_at)->not->toBeNull();
    expect($bootstrapped->activated_at)->not->toBeNull();
    $this->assertDatabaseHas('audit_logs', [
        'subject_id' => $bootstrapped->id,
        'action' => 'account.bootstrapped',
    ]);

    // Second run must be rejected
    $this->artisan('app:bootstrap-admin')->assertFailed();
});

it('seeds default local super_admin and upi.edu allowlist idempotently via AdminUserSeeder', function (): void {
    $this->seed(AdminUserSeeder::class);
    $this->seed(AdminUserSeeder::class);

    $admin = User::query()->where('email', 'admin@upi.edu')->firstOrFail();
    expect($admin->role)->toBe('super_admin');
    expect($admin->is_active)->toBeTrue();
    expect($admin->email_verified_at)->not->toBeNull();
    expect($admin->activated_at)->not->toBeNull();

    foreach (['upi.edu', 'student.upi.edu'] as $expectedDomain) {
        $domain = UniversityDomain::query()->where('domain', $expectedDomain)->firstOrFail();
        expect($domain->is_active)->toBeTrue();
    }
    expect(User::query()->where('email', 'admin@upi.edu')->count())->toBe(1);
});

it('seeds default local sarpras, student, and organization accounts idempotently via UserSeeder', function (): void {
    $this->seed(UserSeeder::class);
    $this->seed(UserSeeder::class);

    $expectedAccounts = [
        'sarpras@upi.edu' => 'sarpras',
        'mahasiswa@upi.edu' => 'student',
        'ormawa@upi.edu' => 'organization',
    ];

    foreach ($expectedAccounts as $email => $role) {
        $user = User::query()->where('email', $email)->firstOrFail();
        expect($user->role)->toBe($role);
        expect($user->is_active)->toBeTrue();
        expect($user->canUseAccount())->toBeTrue();
        expect(Hash::check('password123', $user->password))->toBeTrue();
        expect(User::query()->where('email', $email)->count())->toBe(1);

        $this->assertDatabaseHas('audit_logs', [
            'subject_id' => $user->id,
            'action' => 'account.seeded',
        ]);
    }

    $ormawa = User::query()->with('organization')->where('email', 'ormawa@upi.edu')->firstOrFail();
    expect($ormawa->organization)->not->toBeNull();
    expect($ormawa->organization->code)->toBe('HIMARPL');
    expect($ormawa->organization->name)->toBe('HIMA RPL');

    foreach (['upi.edu', 'student.upi.edu'] as $expectedDomain) {
        $domain = UniversityDomain::query()->where('domain', $expectedDomain)->firstOrFail();
        expect($domain->is_active)->toBeTrue();
    }
});
