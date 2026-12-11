<?php

use App\Models\User;
use App\Modules\Academic\Models\AcademicPeriod;
use App\Modules\Academic\Models\Course;
use App\Modules\Academic\Models\Lecturer;
use App\Modules\Academic\Models\StudentClass;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Models\SystemSetting;
use App\Modules\ScheduleChanges\Services\BusinessDayCalculator;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRequirement;
use App\Modules\Scheduling\Models\ScheduleRun;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

afterEach(function (): void {
    Carbon::setTestNow();
});

function fakeValidPdf(string $name = 'spm.pdf'): UploadedFile
{
    return UploadedFile::fake()->createWithContent(
        $name,
        "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF",
    );
}

/**
 * @return array{
 *     admin: User,
 *     organisasiA: User,
 *     organisasiB: User,
 *     pjA: User,
 *     period: AcademicPeriod,
 *     room1: Room,
 *     room2: Room,
 *     entryA: ScheduleEntry,
 *     monSlot1: TimeSlot,
 *     monSlot2: TimeSlot,
 *     wedSlot1: TimeSlot,
 *     wedSlot2: TimeSlot
 * }
 */
function createOrgRoomLoanFixture(): array
{
    Storage::fake('local');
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
        'entryA' => $entryA,
        'monSlot1' => $monSlot1,
        'monSlot2' => $monSlot2,
        'wedSlot1' => $wedSlot1,
        'wedSlot2' => $wedSlot2,
    ];
}

it('enforces organisasi role guard and supports slot and manual booking modes without issuing approval_code early', function (): void {
    $fx = createOrgRoomLoanFixture();

    // Non-organisasi roles are forbidden
    $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/organisasi/room-loans', [])
        ->assertForbidden();

    $this->actingAs($fx['admin'])
        ->postJson('/api/v1/organisasi/room-loans', [])
        ->assertForbidden();

    // Slot mode on Wednesday 2026-12-09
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
            'spm_file' => fakeValidPdf('spm-slot.pdf'),
        ])
        ->assertCreated();

    $slotResponse
        ->assertJsonPath('data.status', RoomLoanStatus::PendingVerification->value)
        ->assertJsonPath('data.status_label', 'Menunggu Verifikasi')
        ->assertJsonPath('data.approval_code', null)
        ->assertJsonPath('data.time_input_mode', RoomLoan::MODE_SLOT)
        ->assertJsonPath('data.start_time', '13:00')
        ->assertJsonPath('data.end_time', '14:40')
        ->assertJsonPath('data.is_holding_slot', true)
        ->assertJsonPath('data.pic_name', 'Alya Putri');

    $expectedDeadline = app(BusinessDayCalculator::class)
        ->addBusinessDays(now(), SystemSetting::getOrgAdminReviewDeadlineBusinessDays());
    $storedSlotLoan = RoomLoan::query()->findOrFail($slotResponse->json('data.id'));
    expect($storedSlotLoan->approval_code)->toBeNull();
    expect($storedSlotLoan->expires_at?->toIso8601String())->toBe($expectedDeadline->toIso8601String());

    // Manual mode on Saturday (weekend allowed for organization bookings)
    $saturday = '2026-12-05';
    $manualResponse = $this->actingAs($fx['organisasiB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Musyawarah Besar Ormawa',
            'pic_name' => 'Dimas Pratama',
            'pic_phone' => '081234567002',
            'booking_date' => $saturday,
            'time_input_mode' => 'manual',
            'start_time' => '08:00',
            'end_time' => '16:00',
            'attendee_count' => 70,
            'spm_file' => fakeValidPdf('spm-manual.pdf'),
        ])
        ->assertCreated();

    $manualResponse
        ->assertJsonPath('data.time_input_mode', RoomLoan::MODE_MANUAL)
        ->assertJsonPath('data.start_time', '08:00')
        ->assertJsonPath('data.end_time', '16:00')
        ->assertJsonPath('data.approval_code', null);

    // Booking on 2026-12-01 (less than 3 business days away) caps expires_at to start_at
    $tomorrow = '2026-12-01';
    $cappedResponse = $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Rapat Koordinasi Besok',
            'pic_name' => 'Alya Putri',
            'pic_phone' => '081234567001',
            'booking_date' => $tomorrow,
            'start_time' => '15:00',
            'end_time' => '17:00',
            'attendee_count' => 20,
            'spm_file' => fakeValidPdf('spm-capped.pdf'),
        ])
        ->assertCreated();

    $cappedLoan = RoomLoan::query()->findOrFail($cappedResponse->json('data.id'));
    expect($cappedLoan->expires_at?->format('Y-m-d H:i:s'))->toBe('2026-12-01 15:00:00');
});

it('holds slots for all active workflow statuses and releases slots on cancel, reject, expire, or complete', function (): void {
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
            'spm_file' => fakeValidPdf(),
        ])
        ->assertCreated();

    $loan = RoomLoan::query()->findOrFail($created->json('data.id'));

    foreach (RoomLoanStatus::holdingValues() as $holdingStatus) {
        $loan->update(['status' => $holdingStatus]);

        $availability = $this->actingAs($fx['organisasiB'])
            ->getJson("/api/v1/rooms/{$fx['room2']->id}/availability?date={$date}")
            ->assertOk();

        $expectedSlotType = $holdingStatus === RoomLoanStatus::Approved->value
            ? 'organization'
            : 'organization_pending';

        $availability
            ->assertJsonCount(1, 'data.blocks')
            ->assertJsonPath('data.blocks.0.slot_type', $expectedSlotType)
            ->assertJsonPath('data.blocks.0.room_loan_id', $loan->id);

        $this->actingAs($fx['organisasiB'])
            ->postJson('/api/v1/organisasi/room-loans', [
                'room_id' => $fx['room2']->id,
                'event_name' => 'Bentrok Dengan '.$holdingStatus,
                'pic_name' => 'Dimas',
                'pic_phone' => '081234567002',
                'booking_date' => $date,
                'start_time' => '10:00',
                'end_time' => '11:00',
                'attendee_count' => 30,
                'spm_file' => fakeValidPdf(),
            ])
            ->assertStatus(409)
            ->assertJsonPath('code', 'slot_already_taken');
    }

    // Cancel via endpoint releases the slot
    $this->actingAs($fx['organisasiA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loan->id}/cancel")
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::Cancelled->value)
        ->assertJsonPath('data.is_holding_slot', false);

    $this->actingAs($fx['organisasiB'])
        ->getJson("/api/v1/rooms/{$fx['room2']->id}/availability?date={$date}")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    // Also verify rejected / expired / completed release the slot
    foreach ([RoomLoanStatus::Rejected->value, RoomLoanStatus::Expired->value, RoomLoanStatus::Completed->value] as $releasedStatus) {
        $loan->update(['status' => $releasedStatus]);

        $this->actingAs($fx['organisasiB'])
            ->getJson("/api/v1/rooms/{$fx['room2']->id}/availability?date={$date}")
            ->assertOk()
            ->assertJsonCount(0, 'data.blocks');
    }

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
            'spm_file' => fakeValidPdf(),
        ])
        ->assertCreated();
});

it('isolates organization ownership and prevents concurrent race condition on identical slot', function (): void {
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
            'spm_file' => fakeValidPdf(),
        ])
        ->assertCreated();

    $loanId = $created->json('data.id');

    // Second submission for exact same slot fails with 409 slot_already_taken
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
            'spm_file' => fakeValidPdf(),
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    expect(RoomLoan::query()->where('room_id', $fx['room2']->id)->whereDate('booking_date', $date)->count())->toBe(1);

    // Organization B only sees its own list and cannot show/cancel Organization A's loan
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

it('enforces bidirectional conflict detection between academic/PJ schedules and organization room loans', function (): void {
    $fx = createOrgRoomLoanFixture();
    $mondayDate = '2026-12-07'; // Monday (day_of_week = 1), entryA occupies room1 07:00-08:40
    $wednesdayDate = '2026-12-09'; // Wednesday (day_of_week = 3)

    // 1. Organization cannot book a slot occupied by official class schedule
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
            'spm_file' => fakeValidPdf(),
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    // 2. PJ creates temporary move to room2 on 2026-12-09 13:00-14:40 -> Organization cannot book that slot while pending/approved
    $pjTempMove = $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $fx['entryA']->id,
            'change_type' => 'temporary',
            'target_room_id' => $fx['room2']->id,
            'target_date' => $wednesdayDate,
            'time_slot_ids' => [$fx['wedSlot1']->id, $fx['wedSlot2']->id],
            'reason' => 'Pindah sementara kuliah tamu',
        ])
        ->assertCreated();

    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Tabrak Pending PJ',
            'pic_name' => 'Alya',
            'pic_phone' => '081200000001',
            'booking_date' => $wednesdayDate,
            'start_time' => '13:00',
            'end_time' => '14:40',
            'attendee_count' => 25,
            'spm_file' => fakeValidPdf(),
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    // Cancel temporary move so we can test permanent move release behavior cleanly
    $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes/'.$pjTempMove->json('data.id').'/cancel')
        ->assertOk();

    // 3. Organization holds room2 on Friday 2026-12-11 09:00-11:00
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
            'spm_file' => fakeValidPdf(),
        ])
        ->assertCreated();

    // PJ temporary move to Friday 2026-12-11 09:00-11:00 in room2 is rejected with 409 slot_already_taken (NOT merge_available)
    $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $fx['entryA']->id,
            'change_type' => 'temporary',
            'target_room_id' => $fx['room2']->id,
            'target_date' => $fridayDate,
            'time_input_mode' => 'manual',
            'target_start_time' => '09:00',
            'target_end_time' => '11:00',
            'reason' => 'Ingin pakai ruangan yang sudah dibooking organisasi',
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    // PJ permanent move on Fridays 09:00-11:00 in room2 is also blocked by upcoming organization booking
    $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $fx['entryA']->id,
            'change_type' => 'permanent',
            'target_room_id' => $fx['room2']->id,
            'target_day_of_week' => 5,
            'time_input_mode' => 'manual',
            'target_start_time' => '09:00',
            'target_end_time' => '11:00',
            'reason' => 'Pindah permanen ke jam yang ada acara organisasi',
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    // 4. PJ permanently moves entryA from room1 Monday 07:00-08:40 -> room2 Wednesday 13:00-14:40
    $permChange = $this->actingAs($fx['pjA'])
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $fx['entryA']->id,
            'change_type' => 'permanent',
            'target_room_id' => $fx['room2']->id,
            'target_day_of_week' => 3,
            'time_slot_ids' => [$fx['wedSlot1']->id, $fx['wedSlot2']->id],
            'reason' => 'Pindah permanen ke Rabu siang',
        ])
        ->assertCreated();

    $this->actingAs($fx['organisasiA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room2']->id,
            'event_name' => 'Tabrak Pindah Permanen Pending',
            'pic_name' => 'Alya',
            'pic_phone' => '081200000001',
            'booking_date' => $wednesdayDate,
            'start_time' => '13:00',
            'end_time' => '14:40',
            'attendee_count' => 25,
            'spm_file' => fakeValidPdf(),
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    // Approve permanent move
    $this->actingAs($fx['admin'])
        ->postJson('/api/v1/admin/schedule-changes/'.$permChange->json('data.id').'/review', [
            'decision' => 'approved',
        ])
        ->assertOk();

    // Verify old slot (room1 Monday 07:00-08:40) is now free for organization booking!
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
            'spm_file' => fakeValidPdf(),
        ])
        ->assertCreated();

    expect(DB::table('room_loans')->where('id', '>', 0)->count())->toBeGreaterThanOrEqual(2);
});

it('supports multi-room batch booking and break-time booking for organization', function (): void {
    $fx = createOrgRoomLoanFixture();
    $date = '2026-12-16';

    $breakSlot = \App\Modules\Academic\Models\TimeSlot::query()->create([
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
            'spm_file' => fakeValidPdf('spm-multi.pdf'),
        ])
        ->assertCreated();

    $batchResponse
        ->assertJsonPath('meta.count', 2)
        ->assertJsonCount(2, 'data');

    expect(RoomLoan::query()->where('event_name', 'Festival Kampus Multi Ruang')->count())->toBe(2);
});
