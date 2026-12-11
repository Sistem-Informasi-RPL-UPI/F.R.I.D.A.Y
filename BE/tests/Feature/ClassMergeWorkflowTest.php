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
use App\Modules\ScheduleChanges\Notifications\MergeRequestNotification;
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
 *     pjC: User,
 *     pjD: User,
 *     bigRoom: Room,
 *     tightRoom: Room,
 *     entryA: ScheduleEntry,
 *     entryB: ScheduleEntry,
 *     entryC: ScheduleEntry,
 *     entryD: ScheduleEntry,
 *     entryE: ScheduleEntry
 * }
 */
function createMergeFixture(): array
{
    $admin = User::factory()->admin()->create();
    $prodi = StudyProgram::query()->create([
        'code' => 'RPL-MG',
        'name' => 'RPL Merge Test',
        'degree' => 'S1',
        'color_hex' => '#0101B7',
    ]);

    $pjA = User::factory()->pjMataKuliah()->create(['name' => 'PJ Kelas A', 'study_program_id' => $prodi->id]);
    $pjB = User::factory()->pjMataKuliah()->create(['name' => 'PJ Kelas B', 'study_program_id' => $prodi->id]);
    $pjC = User::factory()->pjMataKuliah()->create(['name' => 'PJ Kelas C', 'study_program_id' => $prodi->id]);
    $pjD = User::factory()->pjMataKuliah()->create(['name' => 'PJ Kelas D', 'study_program_id' => $prodi->id]);

    $period = AcademicPeriod::query()->create([
        'code' => '2026-MG',
        'name' => 'Ganjil 2026/2027 MG',
        'semester' => 'ganjil',
        'academic_year' => '2026/2027',
        'start_date' => '2026-09-01',
        'end_date' => '2027-01-31',
        'is_active' => true,
    ]);

    $building = Building::query()->create([
        'code' => 'GD-MG',
        'name' => 'Gedung Merge',
    ]);

    $bigRoom = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'E.01.000-MG',
        'short_code' => 'E1.000',
        'name' => 'Aula Besar',
        'floor' => 1,
        'capacity' => 80,
        'room_type' => 'aula',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    $tightRoom = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.03.001-MG',
        'short_code' => 'B3.001',
        'name' => 'Ruang Sedang',
        'floor' => 3,
        'capacity' => 50,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    $slots = [];
    foreach ([1, 2, 3, 4, 5] as $day) {
        $slots[$day][1] = TimeSlot::query()->create([
            'day_of_week' => $day,
            'slot_order' => 1,
            'start_time' => '07:00',
            'end_time' => '07:50',
            'label' => '07:00 - 07:50',
        ]);
        $slots[$day][2] = TimeSlot::query()->create([
            'day_of_week' => $day,
            'slot_order' => 2,
            'start_time' => '07:50',
            'end_time' => '08:40',
            'label' => '07:50 - 08:40',
        ]);
        $slots[$day][3] = TimeSlot::query()->create([
            'day_of_week' => $day,
            'slot_order' => 3,
            'start_time' => '09:30',
            'end_time' => '10:20',
            'label' => '09:30 - 10:20',
        ]);
        $slots[$day][4] = TimeSlot::query()->create([
            'day_of_week' => $day,
            'slot_order' => 4,
            'start_time' => '10:20',
            'end_time' => '11:10',
            'label' => '10:20 - 11:10',
        ]);
    }

    $lecturerSame = Lecturer::query()->create([
        'study_program_id' => $prodi->id,
        'nip' => '198501012015012001',
        'name' => 'Dr. Rina Marlina',
    ]);
    $lecturerDiff = Lecturer::query()->create([
        'study_program_id' => $prodi->id,
        'nip' => '198602022016011002',
        'name' => 'Dr. Joko Pratama',
    ]);

    $courseSame = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL701',
        'name' => 'Algoritma Lanjut',
        'sks' => 2,
    ]);

    $classA = StudentClass::query()->create(['study_program_id' => $prodi->id, 'name' => '5A', 'cohort_year' => 2024, 'student_count' => 35]);
    $classB = StudentClass::query()->create(['study_program_id' => $prodi->id, 'name' => '5B', 'cohort_year' => 2024, 'student_count' => 35]);
    $classC = StudentClass::query()->create(['study_program_id' => $prodi->id, 'name' => '5C', 'cohort_year' => 2024, 'student_count' => 35]);
    $classD = StudentClass::query()->create(['study_program_id' => $prodi->id, 'name' => '5D', 'cohort_year' => 2024, 'student_count' => 35]);
    $classE = StudentClass::query()->create(['study_program_id' => $prodi->id, 'name' => '5E', 'cohort_year' => 2024, 'student_count' => 35]);

    $reqA = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseSame->id,
        'lecturer_id' => $lecturerSame->id,
        'student_class_id' => $classA->id,
        'duration_slots' => 2,
    ]);
    $reqB = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseSame->id,
        'lecturer_id' => $lecturerSame->id,
        'student_class_id' => $classB->id,
        'duration_slots' => 2,
    ]);
    $reqC = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseSame->id,
        'lecturer_id' => $lecturerSame->id,
        'student_class_id' => $classC->id,
        'duration_slots' => 2,
    ]);
    $reqD = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseSame->id,
        'lecturer_id' => $lecturerDiff->id,
        'student_class_id' => $classD->id,
        'duration_slots' => 2,
    ]);
    $reqE = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseSame->id,
        'lecturer_id' => $lecturerSame->id,
        'student_class_id' => $classE->id,
        'duration_slots' => 2,
    ]);

    $run = ScheduleRun::query()->create([
        'academic_period_id' => $period->id,
        'generated_by' => $admin->id,
        'status' => 'approved',
        'approved_by' => $admin->id,
        'approved_at' => now(),
    ]);

    // Monday 07:00-08:40 in bigRoom (PJ A)
    $entryA = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqA->id,
        'room_id' => $bigRoom->id,
        'time_slot_id' => $slots[1][1]->id,
        'day_of_week' => 1,
        'duration_slots' => 2,
    ]);
    // Tuesday 09:30-11:10 in tightRoom (PJ B)
    $entryB = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqB->id,
        'room_id' => $tightRoom->id,
        'time_slot_id' => $slots[2][3]->id,
        'day_of_week' => 2,
        'duration_slots' => 2,
    ]);
    // Wednesday 07:00-08:40 in tightRoom (PJ C) - room capacity too tight for merge (50 < 70)
    $entryC = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqC->id,
        'room_id' => $tightRoom->id,
        'time_slot_id' => $slots[3][1]->id,
        'day_of_week' => 3,
        'duration_slots' => 2,
    ]);
    // Thursday 07:00-08:40 in bigRoom (PJ D) - different lecturer
    $entryD = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqD->id,
        'room_id' => $bigRoom->id,
        'time_slot_id' => $slots[4][1]->id,
        'day_of_week' => 4,
        'duration_slots' => 2,
    ]);
    // Friday 07:00-08:40 in bigRoom (No PJ assigned)
    $entryE = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqE->id,
        'room_id' => $bigRoom->id,
        'time_slot_id' => $slots[5][1]->id,
        'day_of_week' => 5,
        'duration_slots' => 2,
    ]);

    foreach ([[$pjA, $reqA], [$pjB, $reqB], [$pjC, $reqC], [$pjD, $reqD]] as [$pjUser, $req]) {
        PjAssignment::query()->create([
            'user_id' => $pjUser->id,
            'schedule_requirement_id' => $req->id,
            'status' => PjAssignment::STATUS_APPROVED,
            'reviewed_by' => $admin->id,
            'reviewed_at' => now(),
        ]);
    }

    return compact(
        'admin',
        'pjA',
        'pjB',
        'pjC',
        'pjD',
        'bigRoom',
        'tightRoom',
        'entryA',
        'entryB',
        'entryC',
        'entryD',
        'entryE',
    );
}

it('detects merge eligibility based on course, lecturer, exact time, and combined capacity', function (): void {
    $fixture = createMergeFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        // 1. Eligible merge (same course, same lecturer, exact time 07:00-08:40, capacity 80 >= 70)
        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['bigRoom']->id,
                'target_date' => '2026-12-07',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Ingin ikut kelas A',
            ])
            ->assertStatus(409)
            ->assertJsonPath('code', 'merge_available')
            ->assertJsonPath('details.merge_candidate.host_class_name', '5A')
            ->assertJsonPath('details.merge_candidate.combined_student_count', 70)
            ->assertJsonPath('details.merge_candidate.has_host_pj', true);

        // 2. Capacity insufficient (35 + 35 = 70 > 50)
        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['tightRoom']->id,
                'target_date' => '2026-12-09',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Ruang sempit',
            ])
            ->assertStatus(409)
            ->assertJsonPath('code', 'slot_already_taken');

        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes/merge', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['tightRoom']->id,
                'target_date' => '2026-12-09',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Paksa gabung ruang sempit',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'merge_capacity_exceeded');

        // 3. Different lecturer -> not eligible
        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes/merge', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['bigRoom']->id,
                'target_date' => '2026-12-10',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Dosen berbeda',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'merge_not_eligible');

        // 4. Partial time overlap -> not eligible
        $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes/merge', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['bigRoom']->id,
                'target_date' => '2026-12-07',
                'target_start_time' => '07:50',
                'target_end_time' => '09:30',
                'reason' => 'Jam tidak persis sama',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'merge_not_eligible');
    } finally {
        Carbon::setTestNow();
    }
});

it('completes temporary merge approval flow with host PJ consent, deadline reset, and admin approval', function (): void {
    $fixture = createMergeFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $mergeId = $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes/merge', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['bigRoom']->id,
                'target_date' => '2026-12-07',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Gabung kuliah tamu kelas A',
            ])
            ->assertCreated()
            ->assertJsonPath('data.is_merge_request', true)
            ->assertJsonPath('data.host_pj_status', 'pending')
            ->assertJsonPath('data.host_class.name', '5A')
            ->json('data.id');

        expect($fixture['pjA']->notifications()->where('type', MergeRequestNotification::class)->count())->toBe(1);

        // Admin cannot approve while waiting for host PJ
        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$mergeId}/review", [
                'decision' => 'approved',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'waiting_host_pj_approval');

        // Non-host PJ cannot respond
        $this->actingAs($fixture['pjC'])
            ->postJson("/api/v1/pj/merge-requests/{$mergeId}/respond", [
                'decision' => 'approved',
            ])
            ->assertForbidden();

        // Host PJ sees the incoming merge request
        $this->actingAs($fixture['pjA'])
            ->getJson('/api/v1/pj/merge-requests')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $mergeId);

        // Advance 1 business day; host PJ approves -> admin deadline resets to +3 business days (2026-12-04 10:00)
        Carbon::setTestNow('2026-12-01 10:00:00');

        $respondRes = $this->actingAs($fixture['pjA'])
            ->postJson("/api/v1/pj/merge-requests/{$mergeId}/respond", [
                'decision' => 'approved',
            ])
            ->assertOk()
            ->assertJsonPath('data.host_pj_status', 'approved');

        $resetExpires = Carbon::parse($respondRes->json('data.expires_at'))->setTimezone(config('app.timezone'));
        expect($resetExpires->format('Y-m-d H:i:s'))->toBe('2026-12-04 10:00:00');
        expect($fixture['pjB']->notifications()->where('type', MergeRequestNotification::class)->count())->toBe(1);

        // Admin approves
        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$mergeId}/review", [
                'decision' => 'approved',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        // Both PJ A and PJ B notified of admin approval
        expect($fixture['pjA']->notifications()->where('type', MergeRequestNotification::class)->count())->toBe(2);
        expect($fixture['pjB']->notifications()->where('type', MergeRequestNotification::class)->count())->toBe(2);

        // Availability shows merged slot with both classes
        $availability = $this->actingAs($fixture['pjB'])
            ->getJson("/api/v1/rooms/{$fixture['bigRoom']->id}/availability?date=2026-12-07")
            ->assertOk()
            ->assertJsonCount(1, 'data.blocks')
            ->assertJsonPath('data.blocks.0.slot_type', 'merged')
            ->assertJsonPath('data.blocks.0.total_student_count', 70);

        expect($availability->json('data.blocks.0.merged_classes'))->toHaveCount(2);
    } finally {
        Carbon::setTestNow();
    }
});

it('rejects merge request when host PJ declines with reason and notifies requester', function (): void {
    $fixture = createMergeFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $mergeId = $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes/merge', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['bigRoom']->id,
                'target_date' => '2026-12-07',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Ingin gabung',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['pjA'])
            ->postJson("/api/v1/pj/merge-requests/{$mergeId}/respond", [
                'decision' => 'rejected',
            ])
            ->assertStatus(422);

        $this->actingAs($fixture['pjA'])
            ->postJson("/api/v1/pj/merge-requests/{$mergeId}/respond", [
                'decision' => 'rejected',
                'rejection_reason' => 'Kelas A sedang presentasi kelompok.',
            ])
            ->assertOk()
            ->assertJsonPath('data.host_pj_status', 'rejected')
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejection_reason', 'Kelas A sedang presentasi kelompok.');

        expect($fixture['pjB']->notifications()->where('type', MergeRequestNotification::class)->count())->toBe(1);
    } finally {
        Carbon::setTestNow();
    }
});

it('routes merge request directly to admin when host class has no approved PJ', function (): void {
    $fixture = createMergeFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $mergeId = $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes/merge', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['bigRoom']->id,
                'target_date' => '2026-12-11',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Gabung ke kelas E tanpa PJ',
            ])
            ->assertCreated()
            ->assertJsonPath('data.host_pj_user_id', null)
            ->assertJsonPath('data.host_pj_status', 'not_required')
            ->json('data.id');

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$mergeId}/review", [
                'decision' => 'approved',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $this->actingAs($fixture['pjB'])
            ->getJson("/api/v1/rooms/{$fixture['bigRoom']->id}/availability?date=2026-12-11")
            ->assertOk()
            ->assertJsonPath('data.blocks.0.slot_type', 'merged')
            ->assertJsonPath('data.blocks.0.total_student_count', 70);
    } finally {
        Carbon::setTestNow();
    }
});

it('handles permanent merge by releasing guest old slot from effective_from while keeping past weeks intact', function (): void {
    $fixture = createMergeFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $mergeId = $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes/merge', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'permanent',
                'target_room_id' => $fixture['bigRoom']->id,
                'target_day_of_week' => 1,
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Gabung permanen kelas A & B',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($fixture['pjA'])
            ->postJson("/api/v1/pj/merge-requests/{$mergeId}/respond", [
                'decision' => 'approved',
            ])
            ->assertOk();

        $this->actingAs($fixture['admin'])
            ->postJson("/api/v1/admin/schedule-changes/{$mergeId}/review", [
                'decision' => 'approved',
            ])
            ->assertOk()
            ->assertJsonPath('data.effective_from', '2026-11-30');

        // Past week (< 2026-11-30): class B still occupies Tuesday tightRoom and bigRoom Monday is unmerged
        $this->actingAs($fixture['pjB'])
            ->getJson("/api/v1/rooms/{$fixture['tightRoom']->id}/availability?date=2026-11-24")
            ->assertOk()
            ->assertJsonCount(1, 'data.blocks')
            ->assertJsonPath('data.blocks.0.slot_type', 'permanent');

        $this->actingAs($fixture['pjB'])
            ->getJson("/api/v1/rooms/{$fixture['bigRoom']->id}/availability?date=2026-11-23")
            ->assertOk()
            ->assertJsonCount(1, 'data.blocks')
            ->assertJsonPath('data.blocks.0.slot_type', 'permanent');

        // From 2026-11-30 onward: tightRoom Tuesday slot of class B is released, bigRoom Monday is merged
        $this->actingAs($fixture['pjB'])
            ->getJson("/api/v1/rooms/{$fixture['tightRoom']->id}/availability?date=2026-12-01")
            ->assertOk()
            ->assertJsonCount(0, 'data.blocks');

        $this->actingAs($fixture['pjB'])
            ->getJson("/api/v1/rooms/{$fixture['bigRoom']->id}/availability?date=2026-12-07")
            ->assertOk()
            ->assertJsonCount(1, 'data.blocks')
            ->assertJsonPath('data.blocks.0.slot_type', 'merged')
            ->assertJsonPath('data.blocks.0.total_student_count', 70);

        $this->actingAs($fixture['pjB'])
            ->getJson('/api/v1/pj/my-schedules')
            ->assertOk()
            ->assertJsonPath('data.0.has_active_permanent_move', true)
            ->assertJsonPath('data.0.effective_slot.room.short_code', 'E1.000')
            ->assertJsonPath('data.0.effective_slot.day_of_week', 1);
    } finally {
        Carbon::setTestNow();
    }
});

it('expires merge request and notifies both PJs when host PJ does not respond in time', function (): void {
    $fixture = createMergeFixture();

    try {
        Carbon::setTestNow('2026-11-30 09:00:00');

        $mergeId = $this->actingAs($fixture['pjB'])
            ->postJson('/api/v1/pj/schedule-changes/merge', [
                'schedule_entry_id' => $fixture['entryB']->id,
                'change_type' => 'temporary',
                'target_room_id' => $fixture['bigRoom']->id,
                'target_date' => '2026-12-07',
                'target_start_time' => '07:00',
                'target_end_time' => '08:40',
                'reason' => 'Host PJ tidak merespons',
            ])
            ->assertCreated()
            ->json('data.id');

        Carbon::setTestNow('2026-12-03 09:05:00');

        $this->artisan('schedule-changes:process-deadlines')->assertSuccessful();

        expect(ScheduleChange::query()->findOrFail($mergeId)->status)->toBe(ScheduleChange::STATUS_EXPIRED);
        expect($fixture['pjB']->notifications()->where('type', MergeRequestNotification::class)->count())->toBe(1);
        expect($fixture['pjA']->notifications()->where('type', MergeRequestNotification::class)->count())->toBe(2);
    } finally {
        Carbon::setTestNow();
    }
});
