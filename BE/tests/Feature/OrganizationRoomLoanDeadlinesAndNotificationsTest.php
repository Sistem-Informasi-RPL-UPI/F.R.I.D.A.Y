<?php

use App\Models\User;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Item;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Notifications\RoomLoanStatusNotification;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

afterEach(function (): void {
    Carbon::setTestNow();
});

function makeDeadlineTestPdf(string $name = 'final-doc.pdf'): UploadedFile
{
    $padding = str_repeat('A', 160 * 1024);

    return UploadedFile::fake()->createWithContent(
        $name,
        "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n{$padding}\ntrailer\n<<>>\n%%EOF",
    );
}

/**
 * @return array{admin: User, akademik: User, org: User, otherOrg: User, room: Room, item: Item}
 */
function createDeadlineFixture(): array
{
    Storage::fake('local');
    Carbon::setTestNow(Carbon::parse('2026-11-30 09:00:00'));

    $admin = User::factory()->admin()->create(['is_active' => true]);
    $akademik = User::factory()->akademik()->create(['is_active' => true]);
    $org = User::factory()->organisasi()->create(['name' => 'HIMARPL', 'is_active' => true]);
    $otherOrg = User::factory()->organisasi()->create(['name' => 'BEM', 'is_active' => true]);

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

    $item = Item::query()->create([
        'code' => 'MIC-DL-01',
        'name' => 'Mic Deadline',
        'category' => 'Audio',
        'total_stock' => 2,
        'available_stock' => 2,
        'is_active' => true,
    ]);

    return compact('admin', 'akademik', 'org', 'otherOrg', 'room', 'item');
}

it('expires awaiting_final_document and needs_revision once event start time arrives while keeping pending_archive_verification active', function (): void {
    $fx = createDeadlineFixture();
    $date = '2026-12-05';

    // 1. Loan left in awaiting_final_document (with room + item)
    $loanAwaiting = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Acara Belum Upload Final',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 30,
            'items' => [
                ['item_id' => $fx['item']->id, 'quantity' => 1],
            ],
        ])
        ->assertCreated()
        ->json('data.id');

    // 2. Loan in needs_revision
    $loanNeedsRevision = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'event_name' => 'Acara Perlu Revisi',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '13:00',
            'end_time' => '15:00',
            'items' => [
                ['item_id' => $fx['item']->id, 'quantity' => 1],
            ],
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($fx['org'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanNeedsRevision}/final-document", [
            'final_file' => makeDeadlineTestPdf('rev.pdf'),
        ])
        ->assertOk();

    $this->actingAs($fx['akademik'])
        ->postJson("/api/v1/admin/room-loans/{$loanNeedsRevision}/verify-archive", [
            'decision' => 'needs_revision',
            'revision_note' => 'Perbaiki stempel.',
        ])
        ->assertOk();

    // 3. Loan already uploaded final doc -> pending_archive_verification (must NOT expire)
    $loanPendingArchive = $this->actingAs($fx['org'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Acara Menunggu Verifikasi Admin',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '16:00',
            'end_time' => '18:00',
            'attendee_count' => 25,
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($fx['org'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanPendingArchive}/final-document", [
            'final_file' => makeDeadlineTestPdf('pending-archive.pdf'),
        ])
        ->assertOk();

    // Before event start (2026-12-05 08:30): none expire
    Carbon::setTestNow(Carbon::parse('2026-12-05 08:30:00'));
    $this->artisan('room-loans:process-deadlines')
        ->assertExitCode(0);

    expect(RoomLoan::query()->findOrFail($loanAwaiting)->status)->toBe(RoomLoanStatus::AwaitingFinalDocument->value)
        ->and(RoomLoan::query()->findOrFail($loanNeedsRevision)->status)->toBe(RoomLoanStatus::NeedsRevision->value)
        ->and(RoomLoan::query()->findOrFail($loanPendingArchive)->status)->toBe(RoomLoanStatus::PendingArchiveVerification->value);

    // At 2026-12-05 18:00: awaiting_final_document & needs_revision expire, pending_archive_verification stays active
    Carbon::setTestNow(Carbon::parse('2026-12-05 18:00:00'));
    $this->artisan('room-loans:process-deadlines')
        ->assertExitCode(0);

    expect(RoomLoan::query()->findOrFail($loanAwaiting)->status)->toBe(RoomLoanStatus::Expired->value)
        ->and(RoomLoan::query()->findOrFail($loanNeedsRevision)->status)->toBe(RoomLoanStatus::Expired->value)
        ->and(RoomLoan::query()->findOrFail($loanPendingArchive)->status)->toBe(RoomLoanStatus::PendingArchiveVerification->value);

    // Item stock and room slot for 09:00-11:00 are now released
    $availAfterExpire = $this->actingAs($fx['otherOrg'])
        ->getJson("/api/v1/facilities/items/availability?booking_date={$date}&start_time=09:00&end_time=11:00")
        ->assertOk();
    $micAfterExpire = collect($availAfterExpire->json('data'))->firstWhere('id', $fx['item']->id);
    expect($micAfterExpire['available_quantity'])->toBe(2);

    $this->actingAs($fx['otherOrg'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Booking Pengganti Setelah Kedaluwarsa',
            'pic_name' => 'Rafi',
            'pic_phone' => '081234560001',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 20,
        ])
        ->assertCreated();

    // Organization receives RoomLoanStatusNotification records
    $statusNotifications = $fx['org']->fresh()->notifications()
        ->where('type', RoomLoanStatusNotification::class)
        ->count();
    expect($statusNotifications)->toBeGreaterThanOrEqual(4);
});
