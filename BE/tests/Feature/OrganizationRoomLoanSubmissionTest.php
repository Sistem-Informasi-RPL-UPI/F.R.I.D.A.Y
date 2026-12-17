<?php

use App\Models\User;
use App\Modules\Academic\Models\AcademicPeriod;
use App\Modules\Academic\Models\Course;
use App\Modules\Academic\Models\Lecturer;
use App\Modules\Academic\Models\StudentClass;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Item;
use App\Modules\Facilities\Models\Room;
use App\Modules\Identity\Models\Organization;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRequirement;
use App\Modules\Scheduling\Models\ScheduleRun;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

it('reserves multiple dates under a single application with one final document', function (): void {
    $fx = createOrgRoomLoanFixture();
    Storage::fake('local');
    $dates = ['2026-12-02', '2027-01-04'];
    $payload = [
        'room_id' => $fx['room2']->id,
        'event_name' => 'Pelatihan dua hari',
        'pic_name' => 'Alya',
        'pic_phone' => '081234567001',
        'booking_dates' => array_reverse($dates),
        'start_time' => '09:00',
        'end_time' => '11:00',
        'attendee_count' => 30,
        'items' => [['item_id' => $fx['itemProjector']->id, 'quantity' => 3]],
    ];

    $response = $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', $payload)
        ->assertCreated()
        ->assertJsonPath('data.booking_dates', $dates)
        ->assertJsonPath('data.items.0.booking_date', $dates[0])
        ->assertJsonPath('data.items.1.booking_date', $dates[1]);
    $loanId = $response->json('data.id');

    $this->getJson('/api/v1/organisasi/room-loans')->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/organisasi/calendar?month=2027-01')
        ->assertJsonPath('data.0.id', $loanId);
    $roomId = $fx['room2']->id;
    $this->getJson("/api/v1/rooms/{$roomId}/availability?date={$dates[1]}")
        ->assertJsonPath('data.blocks.0.room_loan_id', $loanId);
    $this->getJson("/api/v1/rooms/{$roomId}/availability?date=2026-12-03")
        ->assertJsonCount(0, 'data.blocks');

    // Isolate the room conflict. Unreturned items reserve stock across all dates.
    $this->actingAs($fx['organisasiB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            ...$payload,
            'items' => [],
            'booking_dates' => ['2026-12-03', $dates[1]],
        ])
        ->assertConflict()
        ->assertJsonPath('details.booking_date', $dates[1]);
    $this->postJson('/api/v1/organisasi/room-loans', [
        ...$payload,
        'room_id' => null,
        'booking_dates' => ['2026-12-03', $dates[1]],
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'insufficient_item_stock')
        ->assertJsonPath('details.booking_date', '2026-12-03');
    expect(RoomLoan::query()->where('user_id', $fx['organisasiB']->id)->count())->toBe(0);

    $padding = str_repeat('A', 160 * 1024);
    $file = UploadedFile::fake()->createWithContent(
        'final.pdf',
        "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n{$padding}\ntrailer\n<<>>\n%%EOF",
    );
    $this->actingAs($fx['organisasiA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", ['final_file' => $file])
        ->assertOk()
        ->assertJsonPath('data.booking_dates', $dates)
        ->assertJsonCount(1, 'data.documents');
});

afterEach(function (): void {
    Carbon::setTestNow();
});

/**
 * @return array{
 *     admin: User,
 *     organisasiA: User,
 *     organisasiB: User,
 *     pjA: User,
 *     period: AcademicPeriod,
 *     room1: Room,
 *     room2: Room,
 *     itemProjector: Item,
 *     itemMic: Item,
 *     entryA: ScheduleEntry,
 *     monSlot1: TimeSlot,
 *     monSlot2: TimeSlot,
 *     wedSlot1: TimeSlot,
 *     wedSlot2: TimeSlot
 * }
 */
function createOrgRoomLoanFixture(): array
{
    Carbon::setTestNow(Carbon::parse('2026-11-30 09:00:00'));

    $admin = User::factory()->admin()->create(['is_active' => true]);
    $organisasiA = User::factory()->organisasi()->create([
        'name' => 'Himpunan Mahasiswa RPL',
        'is_active' => true,
    ]);
    $organisasiB = User::factory()->organisasi()->create([
        'name' => 'BEM Kampus Cibiru',
        'is_active' => true,
    ]);

    $prodi = StudyProgram::query()->create([
        'code' => 'RPL-ORG',
        'name' => 'RPL Org Test',
        'degree' => 'S1',
        'color_hex' => '#0101B7',
    ]);
    $pjA = User::factory()->pjMataKuliah()->create(['study_program_id' => $prodi->id]);

    $period = AcademicPeriod::query()->create([
        'code' => '2026-ORG',
        'name' => 'Ganjil 2026/2027 Org',
        'semester' => 'ganjil',
        'academic_year' => '2026/2027',
        'start_date' => '2026-09-01',
        'end_date' => '2027-01-31',
        'is_active' => true,
    ]);

    $building = Building::query()->create([
        'code' => 'GD-ORG',
        'name' => 'Gedung Organisasi',
    ]);

    $room1 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.001-ORG',
        'short_code' => 'B2.001',
        'name' => 'Ruang Serbaguna 1',
        'floor' => 2,
        'capacity' => 60,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    $room2 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.002-ORG',
        'short_code' => 'B2.002',
        'name' => 'Ruang Serbaguna 2',
        'floor' => 2,
        'capacity' => 80,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    $itemProjector = Item::query()->create([
        'code' => 'PRJ-ORG-01',
        'name' => 'Proyektor Epson',
        'category' => 'Elektronik',
        'total_stock' => 4,
        'available_stock' => 4,
        'is_active' => true,
    ]);

    $itemMic = Item::query()->create([
        'code' => 'MIC-ORG-01',
        'name' => 'Mic Wireless',
        'category' => 'Audio',
        'total_stock' => 6,
        'available_stock' => 6,
        'is_active' => true,
    ]);

    $monSlot1 = TimeSlot::query()->create([
        'day_of_week' => 1,
        'slot_order' => 1,
        'start_time' => '07:00',
        'end_time' => '07:50',
        'label' => '07:00 - 07:50',
    ]);
    $monSlot2 = TimeSlot::query()->create([
        'day_of_week' => 1,
        'slot_order' => 2,
        'start_time' => '07:50',
        'end_time' => '08:40',
        'label' => '07:50 - 08:40',
    ]);
    $wedSlot1 = TimeSlot::query()->create([
        'day_of_week' => 3,
        'slot_order' => 1,
        'start_time' => '13:00',
        'end_time' => '13:50',
        'label' => '13:00 - 13:50',
    ]);
    $wedSlot2 = TimeSlot::query()->create([
        'day_of_week' => 3,
        'slot_order' => 2,
        'start_time' => '13:50',
        'end_time' => '14:40',
        'label' => '13:50 - 14:40',
    ]);

    $lecturer = Lecturer::query()->create([
        'study_program_id' => $prodi->id,
        'nip' => '198801012018011099',
        'name' => 'Dr. Cahya Pratama',
    ]);

    $course = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL601',
        'name' => 'Arsitektur Perangkat Lunak',
        'sks' => 2,
        'default_room_type' => 'kelas',
    ]);

    $studentClass = StudentClass::query()->create([
        'study_program_id' => $prodi->id,
        'name' => '3A',
        'cohort_year' => 2024,
        'student_count' => 35,
    ]);

    $run = ScheduleRun::query()->create([
        'academic_period_id' => $period->id,
        'generated_by' => $admin->id,
        'status' => 'approved',
        'approved_by' => $admin->id,
        'approved_at' => now(),
    ]);

    $reqA = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $course->id,
        'lecturer_id' => $lecturer->id,
        'student_class_id' => $studentClass->id,
        'duration_slots' => 2,
    ]);

    $entryA = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqA->id,
        'room_id' => $room1->id,
        'day_of_week' => 1,
        'time_slot_id' => $monSlot1->id,
        'duration_slots' => 2,
    ]);

    PjAssignment::query()->create([
        'user_id' => $pjA->id,
        'schedule_requirement_id' => $reqA->id,
        'status' => PjAssignment::STATUS_APPROVED,
        'reviewed_by' => $admin->id,
        'reviewed_at' => now(),
    ]);

    return [
        'admin' => $admin,
        'organisasiA' => $organisasiA,
        'organisasiB' => $organisasiB,
        'pjA' => $pjA,
        'period' => $period,
        'room1' => $room1,
        'room2' => $room2,
        'itemProjector' => $itemProjector,
        'itemMic' => $itemMic,
        'entryA' => $entryA,
        'monSlot1' => $monSlot1,
        'monSlot2' => $monSlot2,
        'wedSlot1' => $wedSlot1,
        'wedSlot2' => $wedSlot2,
    ];
}

it('enforces organisasi role guard and supports room-only, item-only, and combined submissions without initial upload', function (): void {
    $fx = createOrgRoomLoanFixture();

    $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/organisasi/room-loans', [])
        ->assertForbidden();

    $this->actingAs($fx['admin'])
        ->postJson('/api/v1/organisasi/room-loans', [])
        ->assertForbidden();

    // Neither room nor items -> 422 room_or_items_required
    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'event_name' => 'Pengajuan Kosong',
            'pic_name' => 'Alya Putri',
            'pic_phone' => '081234567001',
            'booking_date' => '2026-12-09',
            'start_time' => '09:00',
            'end_time' => '11:00',
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'room_or_items_required');

    // 1. Room-only submission in slot mode
    $wednesday = '2026-12-09';
    $slotResponse = $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Workshop Git & CI',
            'pic_name' => 'Alya Putri',
            'pic_phone' => '081234567001',
            'event_description' => 'Pelatihan mahasiswa semester 3',
            'booking_date' => $wednesday,
            'time_slot_ids' => [$fx['wedSlot1']->id, $fx['wedSlot2']->id],
            'attendee_count' => 45,
        ])
        ->assertCreated();

    $slotResponse
        ->assertJsonPath('data.status', RoomLoanStatus::AwaitingFinalDocument->value)
        ->assertJsonPath('data.status_label', 'Menunggu Dokumen Final')
        ->assertJsonPath('data.time_input_mode', RoomLoan::MODE_SLOT)
        ->assertJsonPath('data.start_time', '13:00')
        ->assertJsonPath('data.end_time', '14:40')
        ->assertJsonPath('data.is_holding_slot', true)
        ->assertJsonPath('data.has_items', false)
        ->assertJsonPath('data.pic_name', 'Alya Putri');

    $storedSlotLoan = RoomLoan::query()->findOrFail($slotResponse->json('data.id'));
    expect($storedSlotLoan->expires_at?->format('Y-m-d H:i:s'))->toBe('2026-12-09 13:00:00');

    // 2. Item-only submission (no room_id, no attendee_count)
    $itemOnlyResponse = $this->actingAs($fx['organisasiB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'event_name' => 'Lomba Akustik Outdoor',
            'pic_name' => 'Dimas Pratama',
            'pic_phone' => '081234567002',
            'booking_date' => '2026-12-05',
            'time_input_mode' => 'manual',
            'start_time' => '08:00',
            'end_time' => '16:00',
            'items' => [
                ['item_id' => $fx['itemMic']->id, 'quantity' => 3],
            ],
        ])
        ->assertCreated();

    $itemOnlyResponse
        ->assertJsonPath('data.room_id', null)
        ->assertJsonPath('data.room', null)
        ->assertJsonPath('data.has_items', true)
        ->assertJsonPath('data.all_items_returned', false)
        ->assertJsonCount(1, 'data.items')
        ->assertJsonPath('data.items.0.item_id', $fx['itemMic']->id)
        ->assertJsonPath('data.items.0.quantity', 3);

    // 3. Combined Room + Items submission
    $combinedResponse = $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Seminar Gabungan Fasilitas',
            'pic_name' => 'Alya Putri',
            'pic_phone' => '081234567001',
            'booking_date' => '2026-12-05',
            'start_time' => '09:00',
            'end_time' => '12:00',
            'attendee_count' => 50,
            'items' => [
                ['item_id' => $fx['itemProjector']->id, 'quantity' => 2],
                ['item_id' => $fx['itemMic']->id, 'quantity' => 2],
            ],
        ])
        ->assertCreated();

    $combinedResponse
        ->assertJsonPath('data.room.id', $fx['room2']->id)
        ->assertJsonPath('data.has_items', true)
        ->assertJsonCount(2, 'data.items');

    // Calendar endpoint returns all blocking events in December 2026
    $this->actingAs($fx['organisasiA'])
        ->getJson('/api/v1/organisasi/calendar?month=2026-12')
        ->assertOk()
        ->assertJsonCount(3, 'data');
});

it('validates item stock availability per time range and blocks overbooking while allowing non-overlapping slots', function (): void {
    $fx = createOrgRoomLoanFixture();
    $date = '2026-12-11';

    // Org A reserves 3 of 4 projectors for 08:00-11:00
    $loanAResponse = $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'event_name' => 'Pagi A',
            'pic_name' => 'Alya',
            'pic_phone' => '081234567001',
            'booking_date' => $date,
            'start_time' => '08:00',
            'end_time' => '11:00',
            'items' => [
                ['item_id' => $fx['itemProjector']->id, 'quantity' => 3],
            ],
        ])
        ->assertCreated();

    // Overlapping window 09:00-12:00 shows only 1 projector available
    $availOverlap = $this->actingAs($fx['organisasiB'])
        ->getJson("/api/v1/facilities/items/availability?booking_date={$date}&start_time=09:00&end_time=12:00")
        ->assertOk();

    $projectorOverlap = collect($availOverlap->json('data'))->firstWhere('id', $fx['itemProjector']->id);
    expect($projectorOverlap['total_stock'])->toBe(4)
        ->and($projectorOverlap['reserved_quantity'])->toBe(3)
        ->and($projectorOverlap['available_quantity'])->toBe(1);

    // Requesting 2 projectors in overlapping window fails with 422 insufficient_item_stock
    $this->actingAs($fx['organisasiB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'event_name' => 'Bentrok Stok',
            'pic_name' => 'Dimas',
            'pic_phone' => '081234567002',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '12:00',
            'items' => [
                ['item_id' => $fx['itemProjector']->id, 'quantity' => 2],
            ],
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'insufficient_item_stock');

    // Unreturned physical units also reduce stock across other time windows until returned or cancelled
    $availAfternoon = $this->actingAs($fx['organisasiB'])
        ->getJson("/api/v1/facilities/items/availability?booking_date={$date}&start_time=13:00&end_time=16:00")
        ->assertOk();

    $projectorAfternoon = collect($availAfternoon->json('data'))->firstWhere('id', $fx['itemProjector']->id);
    expect($projectorAfternoon['available_quantity'])->toBe(1);

    $this->actingAs($fx['organisasiB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'event_name' => 'Siang B',
            'pic_name' => 'Dimas',
            'pic_phone' => '081234567002',
            'booking_date' => $date,
            'start_time' => '13:00',
            'end_time' => '16:00',
            'items' => [
                ['item_id' => $fx['itemProjector']->id, 'quantity' => 1],
            ],
        ])
        ->assertCreated();

    // Cancelling Org A loan releases its 3 units (1 remains held by Org B -> 3 available)
    $loanAId = $loanAResponse->json('data.id');
    $this->actingAs($fx['organisasiA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanAId}/cancel")
        ->assertOk();

    $availAfterCancel = $this->actingAs($fx['organisasiB'])
        ->getJson("/api/v1/facilities/items/availability?booking_date={$date}&start_time=09:00&end_time=12:00")
        ->assertOk();

    $projectorAfterCancel = collect($availAfterCancel->json('data'))->firstWhere('id', $fx['itemProjector']->id);
    expect($projectorAfterCancel['available_quantity'])->toBe(3);
});

it('holds slots for all blocking statuses including early completed archival and releases on cancel or expire', function (): void {
    $fx = createOrgRoomLoanFixture();
    $date = '2026-12-10';

    $created = $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Seminar Nasional RPL',
            'pic_name' => 'Alya Putri',
            'pic_phone' => '081234567001',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '12:00',
            'attendee_count' => 50,
        ])
        ->assertCreated();

    $loan = RoomLoan::query()->findOrFail($created->json('data.id'));

    foreach (RoomLoanStatus::blockingValues() as $blockingStatus) {
        $loan->update(['status' => $blockingStatus]);

        $availability = $this->actingAs($fx['organisasiB'])
            ->getJson("/api/v1/rooms/{$fx['room2']->id}/availability?date={$date}")
            ->assertOk();

        $expectedSlotType = in_array($blockingStatus, [
            RoomLoanStatus::Completed->value,
            RoomLoanStatus::AwaitingItemReturn->value,
        ], true)
            ? 'organization'
            : 'organization_pending';

        $availability
            ->assertJsonCount(1, 'data.blocks')
            ->assertJsonPath('data.blocks.0.slot_type', $expectedSlotType)
            ->assertJsonPath('data.blocks.0.room_loan_id', $loan->id);

        $this->actingAs($fx['organisasiB'])
            ->postJson('/api/v1/organisasi/room-loans', [
                'room_id' => $fx['room2']->id,
                'event_name' => 'Bentrok Dengan '.$blockingStatus,
                'pic_name' => 'Dimas',
                'pic_phone' => '081234567002',
                'booking_date' => $date,
                'start_time' => '10:00',
                'end_time' => '11:00',
                'attendee_count' => 30,
            ])
            ->assertStatus(409)
            ->assertJsonPath('code', 'slot_already_taken');
    }

    // Cancel releases the slot
    $loan->update(['status' => RoomLoanStatus::AwaitingFinalDocument->value]);
    $this->actingAs($fx['organisasiA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loan->id}/cancel")
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::Cancelled->value)
        ->assertJsonPath('data.is_holding_slot', false);

    $this->actingAs($fx['organisasiB'])
        ->getJson("/api/v1/rooms/{$fx['room2']->id}/availability?date={$date}")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    // Expired also releases the slot
    $loan->update(['status' => RoomLoanStatus::Expired->value]);
    $this->actingAs($fx['organisasiB'])
        ->getJson("/api/v1/rooms/{$fx['room2']->id}/availability?date={$date}")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    // Released slot can now be booked cleanly
    $this->actingAs($fx['organisasiB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Pengganti Slot Bebas',
            'pic_name' => 'Dimas',
            'pic_phone' => '081234567002',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 30,
        ])
        ->assertCreated();
});

it('isolates organization ownership and prevents concurrent duplicate booking on identical slot', function (): void {
    $fx = createOrgRoomLoanFixture();
    $date = '2026-12-12';

    $created = $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Acara Organisasi A',
            'pic_name' => 'Alya Putri',
            'pic_phone' => '081234567001',
            'booking_date' => $date,
            'start_time' => '10:00',
            'end_time' => '12:00',
            'attendee_count' => 40,
        ])
        ->assertCreated();

    $loanId = $created->json('data.id');

    $this->actingAs($fx['organisasiB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Balapan Organisasi B',
            'pic_name' => 'Dimas',
            'pic_phone' => '081234567002',
            'booking_date' => $date,
            'start_time' => '10:00',
            'end_time' => '12:00',
            'attendee_count' => 25,
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    expect(RoomLoan::query()->where('room_id', $fx['room2']->id)->whereDate('booking_date', $date)->count())->toBe(1);

    $this->actingAs($fx['organisasiB'])
        ->getJson('/api/v1/organisasi/room-loans')
        ->assertOk()
        ->assertJsonCount(0, 'data');

    $this->actingAs($fx['organisasiB'])
        ->getJson("/api/v1/organisasi/room-loans/{$loanId}")
        ->assertStatus(403)
        ->assertJsonPath('code', 'forbidden');

    $this->actingAs($fx['organisasiB'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/cancel")
        ->assertStatus(403)
        ->assertJsonPath('code', 'forbidden');
});

it('enforces academic priority over organization room loans while protecting academic slots from organization booking', function (): void {
    $fx = createOrgRoomLoanFixture();
    $mondayDate = '2026-12-07';
    $wednesdayDate = '2026-12-09';

    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room1']->id,
            'event_name' => 'Tabrak Kuliah Resmi',
            'pic_name' => 'Alya',
            'pic_phone' => '081200000001',
            'booking_date' => $mondayDate,
            'start_time' => '07:30',
            'end_time' => '08:30',
            'attendee_count' => 30,
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    $pjTempMove = $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $fx['entryA']->id,
            'change_type' => 'temporary',
            'target_room_id' => $fx['room2']->id,
            'target_date' => $wednesdayDate,
            'time_slot_ids' => [$fx['wedSlot1']->id, $fx['wedSlot2']->id],
            'reason' => 'Pindah sementara kuliah tamu',
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'pending');

    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Tabrak Pindah Sementara PJ',
            'pic_name' => 'Alya',
            'pic_phone' => '081200000001',
            'booking_date' => $wednesdayDate,
            'start_time' => '13:00',
            'end_time' => '14:40',
            'attendee_count' => 25,
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes/'.$pjTempMove->json('data.id').'/cancel')
        ->assertOk();

    // Organisasi borrows room2 on Friday 09:00-11:00
    $fridayDate = '2026-12-11';
    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Pelatihan Kepemimpinan',
            'pic_name' => 'Alya',
            'pic_phone' => '081200000001',
            'booking_date' => $fridayDate,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 40,
        ])
        ->assertCreated();

    // PJ room availability hides organization bookings and prioritizes academic schedules
    $this->actingAs($fx['pjA'])
        ->getJson("/api/v1/rooms/{$fx['room2']->id}/availability?date={$fridayDate}")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    // PJ temporary move (2 SKS = 100 minutes) succeeds directly without being blocked by organization loan
    $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $fx['entryA']->id,
            'change_type' => 'temporary',
            'target_room_id' => $fx['room2']->id,
            'target_date' => $fridayDate,
            'time_input_mode' => 'manual',
            'target_start_time' => '09:00',
            'target_end_time' => '10:40',
            'reason' => 'Kuliah prioritas akademik atas jadwal ormawa',
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'pending');

    // Permanent move requires approval and releases old Monday room1 slot
    $permanent = $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $fx['entryA']->id,
            'change_type' => 'permanent',
            'target_room_id' => $fx['room2']->id,
            'target_day_of_week' => 3,
            'time_slot_ids' => [$fx['wedSlot1']->id, $fx['wedSlot2']->id],
            'reason' => 'Pindah permanen ke Rabu siang',
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'pending');

    $this->actingAs($fx['admin'])
        ->postJson('/api/v1/admin/schedule-changes/'.$permanent->json('data.id').'/review', ['decision' => 'approved'])
        ->assertOk()->assertJsonPath('data.status', 'approved');

    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room1']->id,
            'event_name' => 'Pakai Slot Lama Kuliah Yang Pindah Permanen',
            'pic_name' => 'Alya',
            'pic_phone' => '081200000001',
            'booking_date' => $mondayDate,
            'start_time' => '07:00',
            'end_time' => '08:40',
            'attendee_count' => 35,
        ])
        ->assertCreated();

    expect(DB::table('room_loans')->where('id', '>', 0)->count())->toBeGreaterThanOrEqual(2);
});

it('supports multi-room batch booking and break-time booking for organization', function (): void {
    $fx = createOrgRoomLoanFixture();
    $date = '2026-12-16';

    $breakSlot = TimeSlot::query()->create([
        'day_of_week' => 3,
        'slot_order' => 99,
        'start_time' => '12:00:00',
        'end_time' => '13:00:00',
        'label' => 'Istirahat 12:00 - 13:00',
        'is_break' => true,
        'is_active' => true,
    ]);

    // Multi-room batch submission across room1 & room2 including break slot
    $batchResponse = $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_ids' => [$fx['room1']->id, $fx['room2']->id],
            'event_name' => 'Festival Kampus Multi Ruang',
            'pic_name' => 'Dina Amelia',
            'pic_phone' => '081234567899',
            'booking_date' => $date,
            'time_slot_ids' => [$breakSlot->id],
            'attendee_count' => 25,
        ])
        ->assertCreated();

    $batchResponse
        ->assertJsonPath('meta.count', 2)
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.status', RoomLoanStatus::AwaitingFinalDocument->value);

    expect(RoomLoan::query()->where('event_name', 'Festival Kampus Multi Ruang')->count())->toBe(2);
});

it('auto-fills organization name, pic name, and pic phone from completed user profile when omitted', function (): void {
    $fx = createOrgRoomLoanFixture();
    $orgUser = $fx['organisasiA'];
    $orgUser->update([
        'name' => 'Siti Rahmawati',
        'phone' => '081377889900',
        'profile_completed_at' => now(),
    ]);
    Organization::query()->create([
        'user_id' => $orgUser->id,
        'code' => 'HIMARPL-AUTO',
        'name' => 'Himpunan Mahasiswa RPL Resmi',
        'faculty' => 'Kampus Cibiru',
    ]);

    $response = $this->actingAs($orgUser->fresh('organization'))
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Malam Keakraban RPL',
            'booking_date' => '2026-12-12',
            'start_time' => '13:00',
            'end_time' => '16:00',
            'attendee_count' => 45,
        ])
        ->assertCreated();

    $response
        ->assertJsonPath('data.organization_name', 'Himpunan Mahasiswa RPL Resmi')
        ->assertJsonPath('data.pic_name', 'Siti Rahmawati')
        ->assertJsonPath('data.pic_phone', '081377889900');

    // User without phone or contact_phone receives 422 profile_incomplete when omitting pic_phone
    $incompleteOrg = User::factory()->organisasi()->create([
        'name' => 'Pengurus Tanpa HP',
        'phone' => null,
        'is_active' => true,
    ]);

    $this->actingAs($incompleteOrg)
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Acara Tanpa Nomor HP',
            'booking_date' => '2026-12-12',
            'start_time' => '16:30',
            'end_time' => '18:00',
            'attendee_count' => 20,
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'profile_incomplete');
});

it('persists and updates item storage location via facilities items endpoints', function (): void {
    $sarpras = User::factory()->sarpras()->create([
        'is_active' => true,
    ]);

    $created = $this->actingAs($sarpras)
        ->postJson('/api/v1/facilities/items', [
            'code' => 'LOC-TST-01',
            'name' => 'Stand Mic Condenser',
            'category' => 'Audio',
            'description' => 'Stand mic untuk acara seminar',
            'location' => 'Gudang Gedung B Lt. 1',
            'total_stock' => 4,
            'available_stock' => 4,
            'max_per_loan' => 2,
            'condition' => 'baik',
            'is_active' => true,
        ])
        ->assertCreated();

    $created->assertJsonPath('data.location', 'Gudang Gedung B Lt. 1');
    $itemId = $created->json('data.id');

    $updated = $this->actingAs($sarpras)
        ->patchJson("/api/v1/facilities/items/{$itemId}", [
            'location' => 'Lab RPL Gedung E',
        ])
        ->assertOk();

    $updated->assertJsonPath('data.location', 'Lab RPL Gedung E');

    $listed = $this->actingAs($sarpras)
        ->getJson('/api/v1/facilities/items')
        ->assertOk();

    $found = collect($listed->json('data'))->firstWhere('id', $itemId);
    expect($found['location'] ?? null)->toBe('Lab RPL Gedung E');
});

it('allows organization to borrow up to full available stock even when max_per_loan is set', function (): void {
    $fx = createOrgRoomLoanFixture();
    $fx['itemProjector']->update(['max_per_loan' => 2]);

    $date = '2026-12-18';

    $avail = $this->actingAs($fx['organisasiA'])
        ->getJson("/api/v1/facilities/items/availability?booking_date={$date}&start_time=09:00&end_time=11:00")
        ->assertOk();

    $projector = collect($avail->json('data'))->firstWhere('id', $fx['itemProjector']->id);
    expect($projector['max_per_loan'])->toBeNull()
        ->and($projector['available_quantity'])->toBe(4);

    // Exceeding available stock (5 > 4) is still rejected
    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'event_name' => 'Melebihi Stok Tersedia',
            'pic_name' => 'Alya',
            'pic_phone' => '081234567001',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'items' => [['item_id' => $fx['itemProjector']->id, 'quantity' => 5]],
        ])
        ->assertStatus(422);

    // Borrowing all 4 available units succeeds even though max_per_loan=2
    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'event_name' => 'Pinjam Semua Unit Tersedia',
            'pic_name' => 'Alya',
            'pic_phone' => '081234567001',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'items' => [['item_id' => $fx['itemProjector']->id, 'quantity' => 4]],
        ])
        ->assertCreated();
});
