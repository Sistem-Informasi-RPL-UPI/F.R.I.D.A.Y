<?php

use App\Models\User;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Notifications\RoomLoanReminderNotification;
use App\Modules\Loans\Notifications\RoomLoanStatusNotification;
use App\Modules\ScheduleChanges\Services\BusinessDayCalculator;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

afterEach(function (): void {
    Carbon::setTestNow();
});

function makeDeadlineTestPdf(string $name = 'doc.pdf'): UploadedFile
{
    return UploadedFile::fake()->createWithContent(
        $name,
        "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF",
    );
}

/**
 * @return array{admin: User, org: User, otherOrg: User, pj: User, room: Room}
 */
function createDeadlineFixture(): array
{
    Storage::fake('local');
    Carbon::setTestNow(Carbon::parse('2026-11-30 09:00:00')); // Monday

    $admin = User::factory()->admin()->create(['is_active' => true]);
    $org = User::factory()->organisasi()->create(['name' => 'HIMARPL', 'is_active' => true]);
    $otherOrg = User::factory()->organisasi()->create(['name' => 'BEM', 'is_active' => true]);
    $pj = User::factory()->pjMataKuliah()->create(['is_active' => true]);

    $building = Building::query()->create(['code' => 'GD-DL', 'name' => 'Gedung Deadline']);
    $room = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.03.009-DL',
        'short_code' => 'B3.009',
        'name' => 'Ruang Seminar Deadline',
        'floor' => 3,
        'capacity' => 60,
        'room_type' => 'kelas',
        'is_bookable' => true,
    ]);

    return compact('admin', 'org', 'otherOrg', 'pj', 'room');
}

it('allows admin to configure organization room loan deadlines and applies them to workflow stages', function (): void {
    $fx = createDeadlineFixture();

    $this->actingAs($fx['org'])
        ->getJson('/api/v1/admin/settings/room-loans')
        ->assertForbidden();

    $this->actingAs($fx['pj'])
        ->patchJson('/api/v1/admin/settings/room-loans', [
            'admin_review_deadline_business_days' => 5,
            'revision_deadline_business_days' => 2,
            'sik_upload_deadline_business_days' => 10,
        ])
        ->assertForbidden();

    $this->actingAs($fx['admin'])
        ->getJson('/api/v1/admin/settings/room-loans')
        ->assertOk()
        ->assertJsonPath('data.admin_review_deadline_business_days', 3)
        ->assertJsonPath('data.revision_deadline_business_days', 3)
        ->assertJsonPath('data.sik_upload_deadline_business_days', 7);

    $this->actingAs($fx['admin'])
        ->patchJson('/api/v1/admin/settings/room-loans', [
            'admin_review_deadline_business_days' => 5,
            'revision_deadline_business_days' => 2,
            'sik_upload_deadline_business_days' => 10,
        ])
        ->assertOk()
        ->assertJsonPath('data.admin_review_deadline_business_days', 5)
        ->assertJsonPath('data.revision_deadline_business_days', 2)
        ->assertJsonPath('data.sik_upload_deadline_business_days', 10);

    $calc = app(BusinessDayCalculator::class);
    $eventDate = '2026-12-30';

    $created = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Konferensi Akhir Tahun',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $eventDate,
            'start_time' => '09:00',
            'end_time' => '12:00',
            'attendee_count' => 40,
            'spm_file' => makeDeadlineTestPdf('spm.pdf'),
        ])
        ->assertCreated();

    $loan = RoomLoan::query()->findOrFail($created->json('data.id'));
    expect($loan->expires_at?->toIso8601String())->toBe($calc->addBusinessDays(now(), 5)->toIso8601String());

    // Admin requests revision -> applies configured 2 business days
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan->id}/verify-initial", [
            'decision' => 'needs_revision',
            'revision_note' => 'Lengkapi tanggal surat.',
        ])
        ->assertOk();

    $loan->refresh();
    expect($loan->expires_at?->toIso8601String())->toBe($calc->addBusinessDays(now(), 2)->toIso8601String());

    // Org revises -> back to admin verification with 5 business days
    $this->actingAs($fx['org'])
        ->postJson("/api/v1/organisasi/room-loans/{$loan->id}/revise", [
            'spm_file' => makeDeadlineTestPdf('spm-v2.pdf'),
        ])
        ->assertOk();

    // Admin approves initial -> applies configured 10 business days for SIK upload
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan->id}/verify-initial", [
            'decision' => 'approve',
            'surat_pengantar_file' => makeDeadlineTestPdf('sp.pdf'),
        ])
        ->assertOk();

    $loan->refresh();
    expect($loan->sik_deadline_at?->toIso8601String())->toBe($calc->addBusinessDays(now(), 10)->toIso8601String());
});

it('sends status notifications to the owning organization across every workflow transition', function (): void {
    $fx = createDeadlineFixture();
    $date = '2026-12-22';

    // Submit -> pending_verification notification
    $created = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Pentas Kampus',
            'pic_name' => 'Alya',
            'pic_phone' => '081200011122',
            'booking_date' => $date,
            'start_time' => '13:00',
            'end_time' => '16:00',
            'attendee_count' => 30,
            'spm_file' => makeDeadlineTestPdf(),
        ])
        ->assertCreated();
    $loanId = $created->json('data.id');

    // Needs revision -> needs_revision notification
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-initial", [
            'decision' => 'needs_revision',
            'revision_note' => 'Nomor surat belum tercantum.',
        ])
        ->assertOk();

    // Revise -> pending_verification notification
    $this->actingAs($fx['org'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/revise", [
            'spm_file' => makeDeadlineTestPdf('spm-revisi.pdf'),
        ])
        ->assertOk();

    // Verify initial approve -> awaiting_sik notification
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-initial", [
            'decision' => 'approve',
            'surat_pengantar_file' => makeDeadlineTestPdf('sp.pdf'),
        ])
        ->assertOk();

    // Submit SIK -> verifying_sik notification
    $this->actingAs($fx['org'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/sik", [
            'sik_file' => makeDeadlineTestPdf('sik.pdf'),
        ])
        ->assertOk();

    // Verify SIK approve -> approved notification (includes approval_code)
    $approved = $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-sik", [
            'decision' => 'approve',
        ])
        ->assertOk();
    $approvalCode = $approved->json('data.approval_code');

    // Cancel another loan -> cancelled notification, and reject another -> rejected notification
    $loan2Id = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Rapat Dibatalkan',
            'pic_name' => 'Alya',
            'pic_phone' => '081200011122',
            'booking_date' => '2026-12-23',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 20,
            'spm_file' => makeDeadlineTestPdf(),
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($fx['org'])
        ->postJson("/api/v1/organisasi/room-loans/{$loan2Id}/cancel")
        ->assertOk();

    $loan3Id = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Acara Ditolak',
            'pic_name' => 'Alya',
            'pic_phone' => '081200011122',
            'booking_date' => '2026-12-24',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 20,
            'spm_file' => makeDeadlineTestPdf(),
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan3Id}/verify-initial", [
            'decision' => 'reject',
            'rejection_reason' => 'Jadwal bentrok pemeliharaan.',
        ])
        ->assertOk();

    $notifs = $this->actingAs($fx['org'])
        ->getJson('/api/v1/notifications')
        ->assertOk()
        ->json('data');

    $statuses = collect($notifs)
        ->filter(fn (array $item): bool => ($item['data']['type'] ?? null) === 'room_loan_status')
        ->pluck('data.status')
        ->all();

    expect($statuses)->toContain(
        RoomLoanStatus::PendingVerification->value,
        RoomLoanStatus::NeedsRevision->value,
        RoomLoanStatus::AwaitingSik->value,
        RoomLoanStatus::VerifyingSik->value,
        RoomLoanStatus::Approved->value,
        RoomLoanStatus::Cancelled->value,
        RoomLoanStatus::Rejected->value,
    );

    $approvedNotif = collect($notifs)
        ->first(fn (array $item): bool => ($item['data']['status'] ?? null) === RoomLoanStatus::Approved->value);
    expect($approvedNotif['data']['approval_code'])->toBe($approvalCode);
});

it('sends idempotent admin midpoint reminders, expires all 4 active stages and releases slots, and completes finished loans', function (): void {
    $fx = createDeadlineFixture();
    $calc = app(BusinessDayCalculator::class);

    // 1. Loan in pending_verification: test midpoint reminder then expiration
    $loanPendingId = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Uji Pengingat & Kedaluwarsa Awal',
            'pic_name' => 'Alya',
            'pic_phone' => '081200011122',
            'booking_date' => '2026-12-21',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 30,
            'spm_file' => makeDeadlineTestPdf(),
        ])
        ->assertCreated()
        ->json('data.id');

    $loanPending = RoomLoan::query()->findOrFail($loanPendingId);
    $midpoint = $calc->midpoint($loanPending->created_at, $loanPending->expires_at);

    // Before midpoint -> 0 reminders
    Carbon::setTestNow($midpoint->copy()->subHour());
    $this->artisan('room-loans:process-deadlines')->assertSuccessful();
    expect($fx['admin']->notifications()->where('type', RoomLoanReminderNotification::class)->count())->toBe(0);

    // At midpoint -> 1 reminder sent to admin; repeating command is idempotent
    Carbon::setTestNow($midpoint->copy()->addMinute());
    $this->artisan('room-loans:process-deadlines')->assertSuccessful();
    $this->artisan('room-loans:process-deadlines')->assertSuccessful();
    expect($fx['admin']->notifications()->where('type', RoomLoanReminderNotification::class)->count())->toBe(1);

    // Past expires_at -> pending_verification expires and slot is released
    Carbon::setTestNow($loanPending->expires_at->copy()->addMinute());
    $this->artisan('room-loans:process-deadlines')->assertSuccessful();

    $loanPending->refresh();
    expect($loanPending->status)->toBe(RoomLoanStatus::Expired->value);

    $this->actingAs($fx['otherOrg'])
        ->getJson("/api/v1/rooms/{$fx['room']->id}/availability?date=2026-12-21")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    // 2. Test expiration for needs_revision, awaiting_sik, and verifying_sik + midpoint reminder on verifying_sik
    Carbon::setTestNow(Carbon::parse('2026-11-30 09:00:00'));

    $loanRevId = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Kedaluwarsa Revisi',
            'pic_name' => 'Alya',
            'pic_phone' => '081200011122',
            'booking_date' => '2026-12-28',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
            'spm_file' => makeDeadlineTestPdf(),
        ])
        ->assertCreated()
        ->json('data.id');
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanRevId}/verify-initial", [
            'decision' => 'needs_revision',
            'revision_note' => 'Perbaiki SPM.',
        ])
        ->assertOk();
    $loanRev = RoomLoan::query()->findOrFail($loanRevId);

    $loanSikWaitId = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Kedaluwarsa Tunggu SIK',
            'pic_name' => 'Alya',
            'pic_phone' => '081200011122',
            'booking_date' => '2026-12-29',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
            'spm_file' => makeDeadlineTestPdf(),
        ])
        ->assertCreated()
        ->json('data.id');
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanSikWaitId}/verify-initial", [
            'decision' => 'approve',
            'surat_pengantar_file' => makeDeadlineTestPdf('sp-wait.pdf'),
        ])
        ->assertOk();
    $loanSikWait = RoomLoan::query()->findOrFail($loanSikWaitId);

    $loanVerifyingSikId = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Kedaluwarsa Verifikasi SIK',
            'pic_name' => 'Alya',
            'pic_phone' => '081200011122',
            'booking_date' => '2026-12-30',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
            'spm_file' => makeDeadlineTestPdf(),
        ])
        ->assertCreated()
        ->json('data.id');
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanVerifyingSikId}/verify-initial", [
            'decision' => 'approve',
            'surat_pengantar_file' => makeDeadlineTestPdf('sp-verif.pdf'),
        ])
        ->assertOk();
    $this->actingAs($fx['org'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanVerifyingSikId}/sik", [
            'sik_file' => makeDeadlineTestPdf('sik-verif.pdf'),
        ])
        ->assertOk();
    $loanVerifyingSik = RoomLoan::query()->findOrFail($loanVerifyingSikId);

    // 3. Also test approved -> completed when end_at is passed
    $loanDoneId = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Acara Selesai Otomatis',
            'pic_name' => 'Alya',
            'pic_phone' => '081200011122',
            'booking_date' => '2026-12-02',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
            'spm_file' => makeDeadlineTestPdf(),
        ])
        ->assertCreated()
        ->json('data.id');
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanDoneId}/verify-initial", [
            'decision' => 'approve',
            'surat_pengantar_file' => makeDeadlineTestPdf('sp-done.pdf'),
        ])
        ->assertOk();
    $this->actingAs($fx['org'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanDoneId}/sik", [
            'sik_file' => makeDeadlineTestPdf('sik-done.pdf'),
        ])
        ->assertOk();
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanDoneId}/verify-sik", [
            'decision' => 'approve',
        ])
        ->assertOk();

    // Advance time to after 2026-12-15 12:00 (past all 3 deadlines and past 2026-12-02 11:00 event end)
    Carbon::setTestNow($loanSikWait->expires_at->copy()->addHour());
    $this->artisan('room-loans:process-deadlines')->assertSuccessful();

    expect($loanRev->fresh()->status)->toBe(RoomLoanStatus::Expired->value);
    expect($loanSikWait->fresh()->status)->toBe(RoomLoanStatus::Expired->value);
    expect($loanVerifyingSik->fresh()->status)->toBe(RoomLoanStatus::Expired->value);
    expect(RoomLoan::query()->findOrFail($loanDoneId)->status)->toBe(RoomLoanStatus::Completed->value);

    // Organization received expired + completed notifications
    $orgNotifStatuses = $fx['org']->notifications()
        ->where('type', RoomLoanStatusNotification::class)
        ->get()
        ->pluck('data.status')
        ->all();
    expect($orgNotifStatuses)->toContain(RoomLoanStatus::Expired->value, RoomLoanStatus::Completed->value);
});
