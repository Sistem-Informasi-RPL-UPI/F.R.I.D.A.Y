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
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\ScheduleChanges\Notifications\ScheduleChangeReminderNotification;
use App\Modules\ScheduleChanges\Notifications\ScheduleChangeStatusNotification;
use App\Modules\ScheduleChanges\Services\BusinessDayCalculator;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRequirement;
use App\Modules\Scheduling\Models\ScheduleRun;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

/**
 * @return array{
 *     admin: User,
 *     pjA: User,
 *     pjB: User,
 *     unapprovedPj: User,
 *     organisasi: User,
 *     period: AcademicPeriod,
 *     room1: Room,
 *     room2: Room,
 *     smallRoom: Room,
 *     entryA: ScheduleEntry,
 *     entryB: ScheduleEntry,
 *     tueSlot1: TimeSlot,
 *     tueSlot2: TimeSlot
 * }
 */
function createWorkflowFixture(): array
{
    $admin = User::factory()->admin()->create();
    $prodi = StudyProgram::query()->create([
        'code' => 'RPL-WF',
        'name' => 'RPL Workflow Test',
        'degree' => 'S1',
        'color_hex' => '#0101B7',
    ]);

    $pjA = User::factory()->pjMataKuliah()->create(['study_program_id' => $prodi->id]);
    $pjB = User::factory()->pjMataKuliah()->create(['study_program_id' => $prodi->id]);
    $unapprovedPj = User::factory()->pjMataKuliah()->create(['study_program_id' => $prodi->id]);
    $organisasi = User::factory()->organisasi()->create();

    $period = AcademicPeriod::query()->create([
        'code' => '2026-WF',
        'name' => 'Ganjil 2026/2027 WF',
        'semester' => 'ganjil',
        'academic_year' => '2026/2027',
        'start_date' => '2026-09-01',
        'end_date' => '2027-01-31',
        'is_active' => true,
    ]);

    $building = Building::query()->create([
        'code' => 'GD-WF',
        'name' => 'Gedung Workflow',
    ]);

    $room1 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.03.001-WF',
        'short_code' => 'B3.001',
        'name' => 'Ruang Kuliah 1',
        'floor' => 3,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    $room2 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.03.002-WF',
        'short_code' => 'B3.002',
        'name' => 'Ruang Kuliah 2',
        'floor' => 3,
        'capacity' => 50,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    $smallRoom = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'A.03.010-WF',
        'short_code' => 'A3.010',
        'name' => 'Ruang Kecil',
        'floor' => 3,
        'capacity' => 20,
        'room_type' => 'studio',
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
    TimeSlot::query()->create([
        'day_of_week' => 1,
        'slot_order' => 2,
        'start_time' => '07:50',
        'end_time' => '08:40',
        'label' => '07:50 - 08:40',
    ]);

    $tueSlot1 = TimeSlot::query()->create([
        'day_of_week' => 2,
        'slot_order' => 1,
        'start_time' => '07:00',
        'end_time' => '07:50',
        'label' => '07:00 - 07:50',
    ]);
    $tueSlot2 = TimeSlot::query()->create([
        'day_of_week' => 2,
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
    TimeSlot::query()->create([
        'day_of_week' => 3,
        'slot_order' => 2,
        'start_time' => '13:50',
        'end_time' => '14:40',
        'label' => '13:50 - 14:40',
    ]);

    $lecturerA = Lecturer::query()->create([
        'study_program_id' => $prodi->id,
        'nip' => '198701012018011001',
        'name' => 'Dr. Andi Wijaya',
    ]);
    $lecturerB = Lecturer::query()->create([
        'study_program_id' => $prodi->id,
        'nip' => '198903032019012002',
        'name' => 'Dr. Citra Lestari',
    ]);

    $courseA = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL601',
        'name' => 'Kualitas Perangkat Lunak',
        'sks' => 2,
    ]);
    $courseB = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL602',
        'name' => 'Keamanan Aplikasi',
        'sks' => 2,
    ]);

    $classA = StudentClass::query()->create([
        'study_program_id' => $prodi->id,
        'name' => '5A',
        'cohort_year' => 2024,
        'student_count' => 35,
    ]);
    $classB = StudentClass::query()->create([
        'study_program_id' => $prodi->id,
        'name' => '5B',
        'cohort_year' => 2024,
        'student_count' => 32,
    ]);

    $reqA = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseA->id,
        'lecturer_id' => $lecturerA->id,
        'student_class_id' => $classA->id,
        'duration_slots' => 2,
    ]);
    $reqB = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseB->id,
        'lecturer_id' => $lecturerB->id,
        'student_class_id' => $classB->id,
        'duration_slots' => 2,
    ]);

    $run = ScheduleRun::query()->create([
        'academic_period_id' => $period->id,
        'generated_by' => $admin->id,
        'status' => 'approved',
        'approved_by' => $admin->id,
        'approved_at' => now(),
    ]);

    $entryA = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqA->id,
        'room_id' => $room1->id,
        'time_slot_id' => $monSlot1->id,
        'day_of_week' => 1,
        'duration_slots' => 2,
    ]);
    $entryB = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqB->id,
        'room_id' => $room1->id,
        'time_slot_id' => $wedSlot1->id,
        'day_of_week' => 3,
        'duration_slots' => 2,
    ]);

    PjAssignment::query()->create([
        'user_id' => $pjA->id,
        'schedule_requirement_id' => $reqA->id,
        'status' => PjAssignment::STATUS_APPROVED,
        'reviewed_by' => $admin->id,
        'reviewed_at' => now(),
    ]);
    PjAssignment::query()->create([
        'user_id' => $pjB->id,
        'schedule_requirement_id' => $reqB->id,
        'status' => PjAssignment::STATUS_APPROVED,
        'reviewed_by' => $admin->id,
        'reviewed_at' => now(),
    ]);

    return compact(
        'admin',
        'pjA',
        'pjB',
        'unapprovedPj',
        'organisasi',
        'period',
        'room1',
        'room2',
        'smallRoom',
        'entryA',
        'entryB',
        'tueSlot1',
        'tueSlot2',
    );
}

it('calculates Monday-Friday business days and midpoints accurately', function (): void {
    $calculator = app(BusinessDayCalculator::class);

    expect($calculator->addBusinessDays(Carbon::parse('2026-11-30 09:00:00'), 3)->format('Y-m-d H:i:s'))
        ->toBe('2026-12-03 09:00:00');
    expect($calculator->addBusinessDays(Carbon::parse('2026-12-03 10:30:00'), 3)->format('Y-m-d H:i:s'))
        ->toBe('2026-12-08 10:30:00');
    expect($calculator->addBusinessDays(Carbon::parse('2026-12-04 14:15:00'), 1)->format('Y-m-d H:i:s'))
        ->toBe('2026-12-07 14:15:00');
    expect($calculator->midpoint(Carbon::parse('2026-11-30 08:00:00'), Carbon::parse('2026-12-02 08:00:00'))->format('Y-m-d H:i:s'))
        ->toBe('2026-12-01 08:00:00');
});

it('allows admin to configure approval deadline business days and applies it to new submissions', function (): void {
    $fixture = createWorkflowFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $this->actingAs($fixture['pjA'])
            ->getJson('/api/v1/admin/settings/schedule-changes')
            ->assertForbidden();

        $this->actingAs($fixture['organisasi'])
            ->patchJson('/api/v1/admin/settings/schedule-changes', [
                'approval_deadline_business_days' => 5,
            ])
            ->assertForbidden();

        $this->actingAs($fixture['admin'])
            ->getJson('/api/v1/admin/settings/schedule-changes')
            ->assertOk()
            ->assertJsonPath('data.approval_deadline_business_days', 3);

        $this->actingAs($fixture['admin'])
            ->patchJson('/api/v1/admin/settings/schedule-changes', [
                'approval_deadline_business_days' => 5,
            ])
            ->assertOk()
            ->assertJsonPath('data.approval_deadline_business_days', 5);

        $response = $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'manual',
                'target_start_time' => '09:00',
                'target_end_time' => '10:40',
                'reason' => 'Kuliah pengganti',
            ])
            ->assertCreated();

        $expiresAt = Carbon::parse($response->json('data.expires_at'))->setTimezone(config('app.timezone'));
        expect($expiresAt->format('Y-m-d H:i:s'))->toBe('2026-12-07 09:00:00');
    } finally {
        Carbon::setTestNow();
    }
});

it('submits temporary moves in slot or manual mode, prevents race overlaps, and validates ownership and capacity', function (): void {
    $fixture = createWorkflowFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        // Unapproved PJ or wrong owner blocked
        $this->actingAs($fixture['unapprovedPj'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Test',
            ])
            ->assertForbidden()
            ->assertJsonPath('code', 'pj_assignment_not_approved');

        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Milik kelas lain',
            ])
            ->assertForbidden()
            ->assertJsonPath('code', 'forbidden_schedule_entry');

        // Capacity check
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['smallRoom']->id,
                'target_date' => '2026-12-08',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Ruang terlalu kecil',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'room_capacity_exceeded');

        // PJ A submits via slot mode (time_slot_ids)
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_slot_ids' => [$fixture['tueSlot1']->id, $fixture['tueSlot2']->id],
                'reason' => 'Ujian pengganti di slot pagi',
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.time_input_mode', 'slot')
            ->assertJsonPath('data.target_start_time', '07:00')
            ->assertJsonPath('data.target_end_time', '08:40');

        // Overlapping manual submission by PJ B loses the race
        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'manual',
                'target_start_time' => '08:00',
                'target_end_time' => '09:40',
                'reason' => 'Bentrok dengan pending PJ A',
            ])
            ->assertStatus(409)
            ->assertJsonPath('code', 'slot_already_taken');

        // Adjacent manual submission succeeds
        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'manual',
                'target_start_time' => '08:40',
                'target_end_time' => '10:20',
                'reason' => 'Tepat sesudah slot PJ A',
            ])
            ->assertCreated()
            ->assertJsonPath('data.time_input_mode', 'manual');
    } finally {
        Carbon::setTestNow();
    }
});

it('allows owner PJ to cancel a pending request and immediately releases the slot', function (): void {
    $fixture = createWorkflowFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $changeId = $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Akan dibatalkan',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['pjB'])
            ->postJson("/api/v1/pj/schedule-changes/{$changeId}/cancel")
            ->assertForbidden();

        $this->actingAs($fixture['pjA'])
            ->postJson("/api/v1/pj/schedule-changes/{$changeId}/cancel")
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');

        // Slot is now free for PJ B
        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Mengambil slot yang dilepas',
            ])
            ->assertCreated();
    } finally {
        Carbon::setTestNow();
    }
});

it('handles admin rejection and approval for temporary and permanent moves with notifications', function (): void {
    $fixture = createWorkflowFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        // 1. Rejection releases slot and notifies PJ
        $rejectedId = $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Pindah sementara 1',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$rejectedId}/review", [
                'decision' => 'rejected',
            ])
            ->assertStatus(422);

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$rejectedId}/review", [
                'decision' => 'rejected',
                'rejection_reason' => 'Ruangan dipakai rapat fakultas.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejection_reason', 'Ruangan dipakai rapat fakultas.');

        expect($fixture['pjA']->notifications()->where('type', ScheduleChangeStatusNotification::class)->count())->toBe(1);

        // 2. Approved temporary move keeps original slot occupied
        $approvedTempId = $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'UAS pengganti',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$approvedTempId}/review", [
                'decision' => 'approved',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $this->actingAs($fixture['pjA'])
            ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-12-07")
            ->assertOk()
            ->assertJsonPath('data.blocks.0.slot_type', 'permanent');

        $this->actingAs($fixture['pjA'])
            ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-08")
            ->assertOk()
            ->assertJsonPath('data.blocks.0.slot_type', 'temporary');

        // 3. Approved permanent move applies from approval date until end_date without altering past weeks
        $permId = $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'permanent',
                'target_room_id' => $fixture['room2']->id,
                'target_day_of_week' => 4,
                'target_start_time' => '10:00',
                'target_end_time' => '11:40',
                'reason' => 'Pindah jadwal tetap ke Kamis',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$permId}/review", [
                'decision' => 'approved',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.effective_from', '2026-11-30')
            ->assertJsonPath('data.effective_until', '2027-01-31');

        // Past week (< 2026-11-30) still shows old Monday slot in room1
        $this->actingAs($fixture['pjA'])
            ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-11-23")
            ->assertOk()
            ->assertJsonCount(1, 'data.blocks')
            ->assertJsonPath('data.blocks.0.slot_type', 'permanent');

        // Current/future week (>= 2026-11-30) releases room1 Monday and activates room2 Thursday
        $this->actingAs($fixture['pjA'])
            ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-11-30")
            ->assertOk()
            ->assertJsonCount(0, 'data.blocks');

        $this->actingAs($fixture['pjA'])
            ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-03")
            ->assertOk()
            ->assertJsonCount(1, 'data.blocks')
            ->assertJsonPath('data.blocks.0.slot_type', 'permanent')
            ->assertJsonPath('data.blocks.0.start_time', '10:00');
    } finally {
        Carbon::setTestNow();
    }
});

it('sends midpoint admin reminders idempotently and expires overdue requests to release slots', function (): void {
    $fixture = createWorkflowFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $changeId = $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-10',
                'target_start_time' => '13:00',
                'target_end_time' => '14:40',
                'reason' => 'Akan diuji midpoint dan expire',
            ])
            ->assertCreated()
            ->json('data.id');

        // Midpoint between 2026-11-30 09:00 and 2026-12-03 09:00 is 2026-12-01 21:00
        Carbon::setTestNow('2026-12-01 22:00:00');

        $this->artisan('schedule-changes:process-deadlines')->assertSuccessful();
        $this->artisan('schedule-changes:process-deadlines')->assertSuccessful();

        expect(ScheduleChange::query()->findOrFail($changeId)->midpoint_reminded_at)->not->toBeNull();
        expect($fixture['admin']->notifications()->where('type', ScheduleChangeReminderNotification::class)->count())->toBe(1);

        // Advance past expires_at (2026-12-03 09:00:00)
        Carbon::setTestNow('2026-12-03 09:05:00');

        $this->artisan('schedule-changes:process-deadlines')->assertSuccessful();

        $expired = ScheduleChange::query()->findOrFail($changeId);
        expect($expired->status)->toBe(ScheduleChange::STATUS_EXPIRED);
        expect($fixture['pjA']->notifications()->where('type', ScheduleChangeStatusNotification::class)->count())->toBe(1);

        // Released slot can now be claimed by PJ B
        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-10',
                'target_start_time' => '13:00',
                'target_end_time' => '14:40',
                'reason' => 'Mengambil slot setelah kedaluwarsa',
            ])
            ->assertCreated();
    } finally {
        Carbon::setTestNow();
    }
});

it('orders admin schedule changes with pending first and newest history first by default, and supports sort=oldest', function (): void {
    $fixture = createWorkflowFixture();

    try {
        // 1. Oldest approved request
        Carbon::setTestNow('2026-11-30 09:00:00');
        $oldApprovedId = (int) $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Pengajuan pertama (lama)',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$oldApprovedId}/review", ['decision' => 'approved'])
            ->assertOk();

        // 2. Newer approved request
        Carbon::setTestNow('2026-11-30 10:00:00');
        $newApprovedId = (int) $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-09',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Pengajuan kedua (lebih baru)',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$newApprovedId}/review", ['decision' => 'approved'])
            ->assertOk();

        // 3. Pending request (submitted later, must still appear before history in default 'newest' sort)
        Carbon::setTestNow('2026-11-30 11:00:00');
        $pendingId = (int) $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-10',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Pengajuan menunggu ACC',
            ])
            ->assertCreated()
            ->json('data.id');

        // Default / sort=newest: pending first, then newest history first
        $defaultIds = collect(
            $this->actingAs($fixture['admin'])
                ->getJson('/api/v1/admin/schedule-changes?is_merge_request=0')
                ->assertOk()
                ->json('data'),
        )->pluck('id')->all();

        expect($defaultIds)->toBe([$pendingId, $newApprovedId, $oldApprovedId]);

        // sort=oldest: chronological oldest first
        $oldestIds = collect(
            $this->actingAs($fixture['admin'])
                ->getJson('/api/v1/admin/schedule-changes?is_merge_request=0&sort=oldest')
                ->assertOk()
                ->json('data'),
        )->pluck('id')->all();

        expect($oldestIds)->toBe([$oldApprovedId, $newApprovedId, $pendingId]);
    } finally {
        Carbon::setTestNow();
    }
});

it('enforces exact course SKS duration (1 SKS = 50 minutes) for temporary and permanent moves', function (): void {
    $fixture = createWorkflowFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        // 1. Slot mode with only 1 block for a 2-SKS course -> 422 invalid_sks_duration
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'slot',
                'time_slot_ids' => [$fixture['tueSlot1']->id],
                'reason' => 'Kurang dari 2 SKS',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'invalid_sks_duration');

        // 2. Manual mode < 2 SKS (50 minutes) -> 422 invalid_sks_duration
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'manual',
                'target_start_time' => '07:00',
                'target_end_time' => '07:50',
                'reason' => 'Manual kurang SKS',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'invalid_sks_duration');

        // 3. Manual mode > 2 SKS (300 minutes) -> 422 invalid_sks_duration
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'manual',
                'target_start_time' => '07:00',
                'target_end_time' => '12:00',
                'reason' => 'Manual melebihi SKS',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'invalid_sks_duration');

        // 4. Permanent move with wrong duration -> 422 invalid_sks_duration
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'permanent',
                'target_room_id' => $fixture['room2']->id,
                'target_day_of_week' => 4,
                'time_input_mode' => 'manual',
                'target_start_time' => '07:00',
                'target_end_time' => '16:00',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'invalid_sks_duration');

        // 5. Exact 2 SKS via slot mode succeeds (201)
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'slot',
                'time_slot_ids' => [$fixture['tueSlot1']->id, $fixture['tueSlot2']->id],
                'reason' => 'Durasi tepat 2 SKS',
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending');

        // 6. Exact 2 SKS (100 minutes) permanent move via manual mode succeeds (201)
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'permanent',
                'target_room_id' => $fixture['room2']->id,
                'target_day_of_week' => 4,
                'time_input_mode' => 'manual',
                'target_start_time' => '10:00',
                'target_end_time' => '11:40',
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending');
    } finally {
        Carbon::setTestNow();
    }
});

it('blocks class and lecturer conflicts, rejects identical active slots, allows permanent same-room shift, and preserves duration_slots', function (): void {
    $fixture = createWorkflowFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $classA = StudentClass::query()->where('name', '5A')->firstOrFail();
        $lecturerA = Lecturer::query()->where('nip', '198701012018011001')->firstOrFail();
        $prodi = StudyProgram::query()->where('code', 'RPL-WF')->firstOrFail();

        $otherLecturer = Lecturer::query()->create([
            'study_program_id' => $prodi->id,
            'nip' => '199105052020011003',
            'name' => 'Dr. Eko Prasetyo',
        ]);
        $otherClass = StudentClass::query()->create([
            'study_program_id' => $prodi->id,
            'name' => '5C',
            'cohort_year' => 2024,
            'student_count' => 28,
        ]);
        $otherCourse = Course::query()->create([
            'study_program_id' => $prodi->id,
            'code' => 'RPL603',
            'name' => 'Arsitektur Cloud',
            'sks' => 2,
        ]);

        // Tuesday 07:00-08:40 in room2 for Class 5A with another lecturer -> triggers class_schedule_conflict
        $reqSameClass = ScheduleRequirement::query()->create([
            'academic_period_id' => $fixture['period']->id,
            'course_id' => $otherCourse->id,
            'lecturer_id' => $otherLecturer->id,
            'student_class_id' => $classA->id,
            'duration_slots' => 2,
        ]);
        // Wednesday 13:00-14:40 in room2 for Class 5C with Lecturer A -> triggers lecturer_schedule_conflict
        $reqSameLecturer = ScheduleRequirement::query()->create([
            'academic_period_id' => $fixture['period']->id,
            'course_id' => $otherCourse->id,
            'lecturer_id' => $lecturerA->id,
            'student_class_id' => $otherClass->id,
            'duration_slots' => 2,
        ]);

        $run = ScheduleRun::query()->findOrFail($fixture['entryA']->schedule_run_id);
        $wedSlot1 = TimeSlot::query()->where('day_of_week', 3)->where('slot_order', 1)->firstOrFail();

        ScheduleEntry::query()->create([
            'schedule_run_id' => $run->id,
            'schedule_requirement_id' => $reqSameClass->id,
            'room_id' => $fixture['room2']->id,
            'time_slot_id' => $fixture['tueSlot1']->id,
            'day_of_week' => 2,
            'duration_slots' => 2,
        ]);
        ScheduleEntry::query()->create([
            'schedule_run_id' => $run->id,
            'schedule_requirement_id' => $reqSameLecturer->id,
            'room_id' => $fixture['room2']->id,
            'time_slot_id' => $wedSlot1->id,
            'day_of_week' => 3,
            'duration_slots' => 2,
        ]);

        // 1. Class 5A busy Tuesday 07:00-08:40 in room2 -> blocked when trying room1 at 07:30-09:10
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room1']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'manual',
                'target_start_time' => '07:30',
                'target_end_time' => '09:10',
                'reason' => 'Cek bentrok kelas',
            ])
            ->assertStatus(409)
            ->assertJsonPath('code', 'class_schedule_conflict');

        // 2. Lecturer A busy Wednesday 13:00-14:40 in room2 -> blocked even if moving to room1? (room1 has entryB, use room1 14:00-15:40 wait wedSlot is 13:00-14:40 in room1 for entryB)
        // Use smallRoom (capacity 20 < 35? Use a 3rd room!)
        $building = \App\Modules\Facilities\Models\Building::query()->firstOrFail();
        $room3 = Room::query()->create([
            'building_id' => $building->id,
            'code' => 'B.03.003-WF',
            'short_code' => 'B3.003',
            'name' => 'Ruang Kuliah 3',
            'floor' => 3,
            'capacity' => 45,
            'room_type' => 'kelas',
            'is_bookable' => true,
            'is_schedulable' => true,
        ]);

        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $room3->id,
                'target_date' => '2026-12-09',
                'time_input_mode' => 'manual',
                'target_start_time' => '13:30',
                'target_end_time' => '15:10',
                'reason' => 'Cek bentrok dosen',
            ])
            ->assertStatus(409)
            ->assertJsonPath('code', 'lecturer_schedule_conflict');

        // 3. Exact same active slot rejected with 422 same_as_current_schedule
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'permanent',
                'target_room_id' => $fixture['room1']->id,
                'target_day_of_week' => 1,
                'time_input_mode' => 'manual',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'same_as_current_schedule');

        // 4. Permanent same-room partial time shift succeeds (own entry excluded) and preserves duration_slots
        $shiftId = (int) $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'permanent',
                'target_room_id' => $fixture['room1']->id,
                'target_day_of_week' => 1,
                'time_input_mode' => 'manual',
                'target_start_time' => '07:50',
                'target_end_time' => '09:30',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$shiftId}/review", [
                'decision' => 'approved',
            ])
            ->assertOk();

        $this->actingAs($fixture['pjA'])
            ->getJson('/api/v1/pj/my-schedules')
            ->assertOk()
            ->assertJsonPath('data.0.effective_slot.start_time', '07:50')
            ->assertJsonPath('data.0.effective_slot.duration_slots', 2);
    } finally {
        Carbon::setTestNow();
    }
});

it('enforces today past-time, pending temporary limits, capped expiry, and skip_break SKS calculation', function (): void {
    $fixture = createWorkflowFixture();

    try {
        Carbon::setTestNow('2026-11-30 10:00:00');

        // 1. Past start time on same day rejected
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-11-30',
                'time_input_mode' => 'manual',
                'target_start_time' => '09:00',
                'target_end_time' => '10:40',
                'reason' => 'Sudah lewat jamnya',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'target_time_in_past');

        // 2. Temporary move tomorrow has expires_at capped to session start (2026-12-01 09:30)
        $tomorrowId = (int) $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-01',
                'time_input_mode' => 'manual',
                'target_start_time' => '09:30',
                'target_end_time' => '11:10',
                'reason' => 'Kuliah besok pagi',
            ])
            ->assertCreated()
            ->json('data.id');

        $tomorrowChange = ScheduleChange::query()->findOrFail($tomorrowId);
        expect($tomorrowChange->expires_at?->copy()->setTimezone(config('app.timezone'))->format('Y-m-d H:i:s'))
            ->toBe('2026-12-01 09:30:00');

        // 3. Duplicate pending temporary for same date rejected
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-01',
                'time_input_mode' => 'manual',
                'target_start_time' => '13:00',
                'target_end_time' => '14:40',
                'reason' => 'Tanggal sama duplikat',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'pending_temporary_date_exists');

        // 4. Second pending temporary on another date succeeds with skip_break across 12:00-13:00 (11:30-14:10 = 160m - 60m break = 100m = 2 SKS)
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-08',
                'time_input_mode' => 'manual',
                'target_start_time' => '11:30',
                'target_end_time' => '14:10',
                'skip_break' => true,
                'reason' => 'Lewati jam istirahat 12:00-13:00',
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending');

        // 5. Third concurrent pending temporary request blocked (max 2)
        $this->actingAs($fixture['pjA'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryA']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['room2']->id,
                'target_date' => '2026-12-10',
                'time_input_mode' => 'manual',
                'target_start_time' => '13:00',
                'target_end_time' => '14:40',
                'reason' => 'Melebihi batas 2 pending',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'pending_temporary_limit_reached');

        // 6. Advancing past 2026-12-01 09:30 frees availability immediately & admin review marks it expired
        Carbon::setTestNow('2026-12-01 09:35:00');
        $this->actingAs($fixture['pjA'])
            ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-01")
            ->assertOk()
            ->assertJsonCount(0, 'data.blocks');

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$tomorrowId}/review", [
                'decision' => 'approved',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'change_expired');

        expect(ScheduleChange::query()->findOrFail($tomorrowId)->status)->toBe(ScheduleChange::STATUS_EXPIRED);
    } finally {
        Carbon::setTestNow();
    }
});
