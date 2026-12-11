<?php

use App\Models\User;
use App\Modules\Academic\Models\AcademicPeriod;
use App\Modules\Academic\Models\Course;
use App\Modules\Academic\Models\Lecturer;
use App\Modules\Academic\Models\StudentClass;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Room;
use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\ScheduleChanges\Notifications\ScheduleRunArchivedNotification;
use App\Modules\ScheduleChanges\Services\RoomAvailabilityService;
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
 *     organisasi: User,
 *     prodi: StudyProgram,
 *     period: AcademicPeriod,
 *     room1: Room,
 *     room2: Room,
 *     run: ScheduleRun,
 *     reqA: ScheduleRequirement,
 *     reqB: ScheduleRequirement,
 *     entryA: ScheduleEntry,
 *     entryB: ScheduleEntry,
 *     mondaySlot1: TimeSlot
 * }
 */
function createAvailabilityFixture(): array
{
    $admin = User::factory()->admin()->create();
    $prodi = StudyProgram::query()->create([
        'code' => 'RPL-AV',
        'name' => 'RPL Availability Test',
        'degree' => 'S1',
        'color_hex' => '#0101B7',
    ]);

    $pjA = User::factory()->pjMataKuliah()->create(['study_program_id' => $prodi->id]);
    $pjB = User::factory()->pjMataKuliah()->create(['study_program_id' => $prodi->id]);
    $organisasi = User::factory()->organisasi()->create();

    $period = AcademicPeriod::query()->create([
        'code' => '2026-AV',
        'name' => 'Ganjil 2026/2027',
        'semester' => 'ganjil',
        'academic_year' => '2026/2027',
        'start_date' => '2026-09-01',
        'end_date' => '2027-01-31',
        'is_active' => true,
    ]);

    $building = Building::query()->create([
        'code' => 'GD-AV',
        'name' => 'Gedung Availability',
    ]);

    $room1 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.03.001-T',
        'short_code' => 'B3.001',
        'name' => 'Ruang Perkuliahan 1',
        'floor' => 3,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_schedulable' => true,
    ]);

    $room2 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.03.002-T',
        'short_code' => 'B3.002',
        'name' => 'Ruang Perkuliahan 2',
        'floor' => 3,
        'capacity' => 80,
        'room_type' => 'kelas',
        'is_schedulable' => true,
    ]);

    $mondaySlot1 = TimeSlot::query()->create([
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
    $wednesdaySlot1 = TimeSlot::query()->create([
        'day_of_week' => 3,
        'slot_order' => 1,
        'start_time' => '09:30',
        'end_time' => '10:20',
        'label' => '09:30 - 10:20',
    ]);
    TimeSlot::query()->create([
        'day_of_week' => 3,
        'slot_order' => 2,
        'start_time' => '10:20',
        'end_time' => '11:10',
        'label' => '10:20 - 11:10',
    ]);

    $lecturer = Lecturer::query()->create([
        'study_program_id' => $prodi->id,
        'nip' => '198802022019011001',
        'name' => 'Dr. Siti Aminah',
    ]);

    $courseA = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL501',
        'name' => 'Rekayasa Kebutuhan',
        'sks' => 2,
    ]);
    $courseB = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL502',
        'name' => 'Desain Perangkat Lunak',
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
        'student_count' => 35,
    ]);

    $reqA = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseA->id,
        'lecturer_id' => $lecturer->id,
        'student_class_id' => $classA->id,
        'duration_slots' => 2,
    ]);
    $reqB = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $courseB->id,
        'lecturer_id' => $lecturer->id,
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
        'time_slot_id' => $mondaySlot1->id,
        'day_of_week' => 1,
        'duration_slots' => 2,
    ]);

    $entryB = ScheduleEntry::query()->create([
        'schedule_run_id' => $run->id,
        'schedule_requirement_id' => $reqB->id,
        'room_id' => $room2->id,
        'time_slot_id' => $wednesdaySlot1->id,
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

    return compact(
        'admin',
        'pjA',
        'pjB',
        'organisasi',
        'prodi',
        'period',
        'room1',
        'room2',
        'run',
        'reqA',
        'reqB',
        'entryA',
        'entryB',
        'mondaySlot1',
    );
}

it('maps ScheduleEntry slots to real times and detects overlapping vs adjacent intervals', function (): void {
    $fixture = createAvailabilityFixture();
    $service = app(RoomAvailabilityService::class);

    $range = $service->resolveEntryTimeRange($fixture['entryA']);
    expect($range)->toBe([
        'start_time' => '07:00:00',
        'end_time' => '08:40:00',
    ]);

    expect($service->timesOverlap('08:30', '10:00', '07:00:00', '08:40:00'))->toBeTrue();
    expect($service->timesOverlap('08:40', '10:20', '07:00:00', '08:40:00'))->toBeFalse();

    $overlapCheck = $service->checkConflicts(
        room: $fixture['room1'],
        changeType: ScheduleChange::TYPE_TEMPORARY,
        targetDate: Carbon::parse('2026-12-07'),
        targetDayOfWeek: 1,
        startTime: '08:30',
        endTime: '10:00',
    );
    expect($overlapCheck['has_conflict'])->toBeTrue()
        ->and($overlapCheck['conflicts'])->toHaveCount(1);

    $adjacentCheck = $service->checkConflicts(
        room: $fixture['room1'],
        changeType: ScheduleChange::TYPE_TEMPORARY,
        targetDate: Carbon::parse('2026-12-07'),
        targetDayOfWeek: 1,
        startTime: '08:40',
        endTime: '10:20',
    );
    expect($adjacentCheck['has_conflict'])->toBeFalse();
});

it('shows approved schedule entries as permanent slots on room availability endpoints', function (): void {
    $fixture = createAvailabilityFixture();

    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-12-07")
        ->assertOk()
        ->assertJsonPath('data.mode', 'date')
        ->assertJsonPath('data.day_of_week', 1)
        ->assertJsonPath('data.blocks.0.slot_type', 'permanent')
        ->assertJsonPath('data.blocks.0.start_time', '07:00')
        ->assertJsonPath('data.blocks.0.end_time', '08:40')
        ->assertJsonPath('data.blocks.0.course.code', 'RPL501');

    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?day_of_week=1")
        ->assertOk()
        ->assertJsonPath('data.mode', 'day_of_week')
        ->assertJsonPath('data.blocks.0.slot_type', 'permanent')
        ->assertJsonPath('data.blocks.0.start_time', '07:00')
        ->assertJsonPath('data.blocks.0.end_time', '08:40');
});

it('shows temporary pending and approved moves with origin_label while keeping original permanent slot', function (): void {
    $fixture = createAvailabilityFixture();

    // Pending temporary move to room2 on Tuesday 2026-12-08
    $pendingTemp = ScheduleChange::query()->create([
        'schedule_entry_id' => $fixture['entryA']->id,
        'schedule_requirement_id' => $fixture['reqA']->id,
        'requested_by' => $fixture['pjA']->id,
        'change_type' => ScheduleChange::TYPE_TEMPORARY,
        'target_room_id' => $fixture['room2']->id,
        'target_date' => '2026-12-08',
        'target_day_of_week' => 2,
        'target_start_time' => '13:00:00',
        'target_end_time' => '14:40:00',
        'time_input_mode' => ScheduleChange::MODE_MANUAL,
        'reason' => 'Pengganti libur',
        'status' => ScheduleChange::STATUS_PENDING,
    ]);

    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-08")
        ->assertOk()
        ->assertJsonPath('data.blocks.0.slot_type', 'pending')
        ->assertJsonPath('data.blocks.0.start_time', '13:00')
        ->assertJsonPath('data.blocks.0.end_time', '14:40');

    $pendingTemp->update([
        'status' => ScheduleChange::STATUS_APPROVED,
        'reviewed_by' => $fixture['admin']->id,
        'reviewed_at' => now(),
    ]);

    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-08")
        ->assertOk()
        ->assertJsonPath('data.blocks.0.slot_type', 'temporary')
        ->assertJsonPath('data.blocks.0.origin_label', 'Pindahan dari Senin 07:00–08:40 (B3.001)');

    // Original permanent slot on Monday remains occupied
    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-12-07")
        ->assertOk()
        ->assertJsonPath('data.blocks.0.slot_type', 'permanent');
});

it('holds target slot for pending permanent move while keeping old permanent slot active until approved', function (): void {
    $fixture = createAvailabilityFixture();

    ScheduleChange::query()->create([
        'schedule_entry_id' => $fixture['entryA']->id,
        'schedule_requirement_id' => $fixture['reqA']->id,
        'requested_by' => $fixture['pjA']->id,
        'change_type' => ScheduleChange::TYPE_PERMANENT,
        'target_room_id' => $fixture['room2']->id,
        'target_date' => null,
        'target_day_of_week' => 2,
        'target_start_time' => '10:00:00',
        'target_end_time' => '11:40:00',
        'time_input_mode' => ScheduleChange::MODE_MANUAL,
        'reason' => 'Pindah ruang lebih besar',
        'status' => ScheduleChange::STATUS_PENDING,
    ]);

    // Target slot on Tuesday (day 2) is held as pending
    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?day_of_week=2")
        ->assertOk()
        ->assertJsonPath('data.blocks.0.slot_type', 'pending')
        ->assertJsonPath('data.blocks.0.start_time', '10:00');

    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-08")
        ->assertOk()
        ->assertJsonPath('data.blocks.0.slot_type', 'pending');

    // Old slot on Monday (room1) remains permanent
    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?day_of_week=1")
        ->assertOk()
        ->assertJsonPath('data.blocks.0.slot_type', 'permanent');
});

it('replaces old slot from effective_from onward without altering past weeks on approved permanent move', function (): void {
    $fixture = createAvailabilityFixture();

    ScheduleChange::query()->create([
        'schedule_entry_id' => $fixture['entryA']->id,
        'schedule_requirement_id' => $fixture['reqA']->id,
        'requested_by' => $fixture['pjA']->id,
        'change_type' => ScheduleChange::TYPE_PERMANENT,
        'target_room_id' => $fixture['room2']->id,
        'target_date' => null,
        'target_day_of_week' => 2,
        'target_start_time' => '10:00:00',
        'target_end_time' => '11:40:00',
        'time_input_mode' => ScheduleChange::MODE_MANUAL,
        'reason' => 'Pindah permanen disetujui',
        'status' => ScheduleChange::STATUS_APPROVED,
        'effective_from' => '2026-12-07',
        'effective_until' => $fixture['period']->end_date->toDateString(),
        'reviewed_by' => $fixture['admin']->id,
        'reviewed_at' => '2026-12-07 08:00:00',
    ]);

    // Past week (< 2026-12-07): old Monday slot in room1 stays permanent, Tuesday room2 empty
    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-11-30")
        ->assertOk()
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.slot_type', 'permanent');

    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-01")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    // From 2026-12-07 onward: old Monday room1 is released, Tuesday room2 is permanent
    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-12-07")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-08")
        ->assertOk()
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.slot_type', 'permanent')
        ->assertJsonPath('data.blocks.0.start_time', '10:00')
        ->assertJsonPath('data.blocks.0.end_time', '11:40');
});

it('does not hold slots for rejected, cancelled, or expired changes and displays approved merge blocks', function (): void {
    $fixture = createAvailabilityFixture();

    foreach ([ScheduleChange::STATUS_REJECTED, ScheduleChange::STATUS_CANCELLED, ScheduleChange::STATUS_EXPIRED] as $idx => $status) {
        $hour = 13 + $idx;
        ScheduleChange::query()->create([
            'schedule_entry_id' => $fixture['entryA']->id,
            'schedule_requirement_id' => $fixture['reqA']->id,
            'requested_by' => $fixture['pjA']->id,
            'change_type' => ScheduleChange::TYPE_TEMPORARY,
            'target_room_id' => $fixture['room2']->id,
            'target_date' => '2026-12-09',
            'target_day_of_week' => 3,
            'target_start_time' => sprintf('%02d:00:00', $hour),
            'target_end_time' => sprintf('%02d:50:00', $hour),
            'reason' => "Status {$status}",
            'status' => $status,
        ]);
    }

    // Approved merge of entryA into entryB on Wednesday 09:30-11:10 in room2
    ScheduleChange::query()->create([
        'schedule_entry_id' => $fixture['entryA']->id,
        'schedule_requirement_id' => $fixture['reqA']->id,
        'requested_by' => $fixture['pjA']->id,
        'change_type' => ScheduleChange::TYPE_TEMPORARY,
        'target_room_id' => $fixture['room2']->id,
        'target_date' => '2026-12-09',
        'target_day_of_week' => 3,
        'target_start_time' => '09:30:00',
        'target_end_time' => '11:10:00',
        'reason' => 'Kuliah gabungan',
        'status' => ScheduleChange::STATUS_APPROVED,
        'is_merge_request' => true,
        'merge_target_entry_id' => $fixture['entryB']->id,
        'host_pj_user_id' => $fixture['pjB']->id,
        'host_pj_status' => ScheduleChange::HOST_STATUS_APPROVED,
        'reviewed_by' => $fixture['admin']->id,
        'reviewed_at' => now(),
    ]);

    $response = $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-09")
        ->assertOk()
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.slot_type', 'merged')
        ->assertJsonPath('data.blocks.0.total_student_count', 70);

    expect($response->json('data.blocks.0.merged_classes'))->toHaveCount(2);
});

it('archives old approved schedule run on new approval and handles pending and approved schedule changes safely', function (): void {
    $fixture = createAvailabilityFixture();

    $pendingFromOldRun = ScheduleChange::query()->create([
        'schedule_entry_id' => $fixture['entryA']->id,
        'schedule_requirement_id' => $fixture['reqA']->id,
        'requested_by' => $fixture['pjA']->id,
        'change_type' => ScheduleChange::TYPE_TEMPORARY,
        'target_room_id' => $fixture['room2']->id,
        'target_date' => '2026-12-17',
        'target_day_of_week' => 4,
        'target_start_time' => '10:00:00',
        'target_end_time' => '11:40:00',
        'reason' => 'Pending dari run lama',
        'status' => ScheduleChange::STATUS_PENDING,
    ]);

    $approvedFromOldRun = ScheduleChange::query()->create([
        'schedule_entry_id' => $fixture['entryB']->id,
        'schedule_requirement_id' => $fixture['reqB']->id,
        'requested_by' => $fixture['pjB']->id,
        'change_type' => ScheduleChange::TYPE_TEMPORARY,
        'target_room_id' => $fixture['room1']->id,
        'target_date' => '2026-12-17',
        'target_day_of_week' => 4,
        'target_start_time' => '13:00:00',
        'target_end_time' => '14:40:00',
        'reason' => 'Approved dari run lama',
        'status' => ScheduleChange::STATUS_APPROVED,
        'reviewed_by' => $fixture['admin']->id,
        'reviewed_at' => now(),
    ]);

    $newRun = ScheduleRun::query()->create([
        'academic_period_id' => $fixture['period']->id,
        'generated_by' => $fixture['admin']->id,
        'status' => 'validated',
    ]);

    ScheduleEntry::query()->create([
        'schedule_run_id' => $newRun->id,
        'schedule_requirement_id' => $fixture['reqA']->id,
        'room_id' => $fixture['room2']->id,
        'time_slot_id' => $fixture['mondaySlot1']->id,
        'day_of_week' => 1,
        'duration_slots' => 2,
    ]);

    $this->actingAs($fixture['admin'])
        ->postJson("/api/v1/scheduling/runs/{$newRun->id}/approve")
        ->assertOk()
        ->assertJsonPath('data.status', 'approved');

    expect($fixture['run']->fresh()->status)->toBe('archived');
    expect($pendingFromOldRun->fresh()->status)->toBe(ScheduleChange::STATUS_CANCELLED);
    expect($approvedFromOldRun->fresh()->status)->toBe(ScheduleChange::STATUS_APPROVED);

    expect($fixture['pjA']->notifications()->where('type', ScheduleRunArchivedNotification::class)->count())->toBe(1);
    expect($fixture['pjB']->notifications()->where('type', ScheduleRunArchivedNotification::class)->count())->toBe(1);

    // No ghost blocks from archived run's schedule_changes on 2026-12-17
    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-12-17")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    $this->actingAs($fixture['pjA'])
        ->getJson("/api/v1/rooms/{$fixture['room2']->id}/availability?date=2026-12-10")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');
});

it('enforces approval and role rules on /api/v1/pj/my-schedules while allowing room availability reads', function (): void {
    $fixture = createAvailabilityFixture();
    $unapprovedPj = User::factory()->pjMataKuliah()->create(['study_program_id' => $fixture['prodi']->id]);

    $this->actingAs($unapprovedPj)
        ->getJson('/api/v1/pj/my-schedules')
        ->assertForbidden()
        ->assertJsonPath('code', 'pj_assignment_not_approved');

    $this->actingAs($fixture['organisasi'])
        ->getJson('/api/v1/pj/my-schedules')
        ->assertForbidden();

    $this->actingAs($fixture['organisasi'])
        ->getJson("/api/v1/rooms/{$fixture['room1']->id}/availability?date=2026-12-07")
        ->assertOk();

    $this->actingAs($fixture['pjA'])
        ->getJson('/api/v1/pj/my-schedules')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.course.code', 'RPL501')
        ->assertJsonPath('data.0.lecturer.nip', '198802022019011001')
        ->assertJsonPath('data.0.student_class.name', '5A')
        ->assertJsonPath('data.0.original_slot.start_time', '07:00')
        ->assertJsonPath('data.0.effective_slot.room.short_code', 'B3.001');
});

it('falls back to Penjadwalan jadwal_segmen blocks when no approved ScheduleRun exists', function (): void {
    $pj = User::factory()->pjMataKuliah()->create();
    $building = Building::query()->create([
        'code' => 'GD-B-PJ',
        'name' => 'Gedung B PJ',
    ]);
    $room = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.002-PJ',
        'short_code' => 'B2.002',
        'name' => 'Ruang Perkuliahan B2.002',
        'floor' => 2,
        'capacity' => 36,
        'room_type' => 'kelas',
        'is_schedulable' => true,
    ]);

    Ruangan::ensureSeeded();
    $ruanganB2002 = Ruangan::query()->where('kode', 'B2.002')->firstOrFail();

    PengaturanWaktu::query()->delete();
    PengaturanWaktu::query()->create([
        'durasi_sks' => 50,
        'mulai_pagi' => '07:00',
        'istirahat' => 60,
        'istirahat_mulai' => '12:00',
        'istirahat_selesai' => '13:00',
        'mulai_pagi_jumat' => '07:00',
        'istirahat_mulai_jumat' => '12:00',
        'mulai_siang_jumat' => '13:00',
    ]);

    Dosen::query()->updateOrCreate(
        ['kode' => 'DSN901'],
        ['nama' => 'Dr. Engkos Koswara, M.Pd.', 'status' => 'Dosen Tetap'],
    );

    $mk = MataKuliah::query()->create([
        'prodi' => 'PGSD',
        'kode' => 'DK301-T',
        'nama' => 'Psikologi Pendidikan dan Bimbingan',
        'sks' => 2,
        'semester' => '1',
        'kelas' => 'A',
        'kode_dosen_1' => 'DSN901',
        'active_dosen_mode' => 'dosen1',
        'kebutuhan_ruang' => 'Kelas',
        'status_antrean' => 'ready',
    ]);

    JadwalSegmen::query()->create([
        'mata_kuliah_id' => $mk->id,
        'segmen_ke' => 1,
        'hari' => 'SENIN',
        'ruangan_id' => $ruanganB2002->id,
        'pos_awal' => 1,
        'panjang' => 2,
        'include_break' => false,
    ]);

    $dateResponse = $this->actingAs($pj)
        ->getJson("/api/v1/rooms/{$room->id}/availability?date=2026-12-07")
        ->assertOk()
        ->assertJsonPath('data.mode', 'date')
        ->assertJsonPath('data.day_of_week', 1)
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.slot_type', 'permanent')
        ->assertJsonPath('data.blocks.0.start_time', '07:00')
        ->assertJsonPath('data.blocks.0.end_time', '08:40')
        ->assertJsonPath('data.blocks.0.course.code', 'DK301-T')
        ->assertJsonPath('data.blocks.0.student_class.name', '1A')
        ->assertJsonPath('data.blocks.0.lecturer.name', 'Dr. Engkos Koswara, M.Pd.');

    expect($dateResponse->json('data.time_slots'))->not->toBeEmpty();

    $this->actingAs($pj)
        ->getJson("/api/v1/rooms/{$room->id}/availability?day_of_week=1")
        ->assertOk()
        ->assertJsonPath('data.mode', 'day_of_week')
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.course.code', 'DK301-T');

    $service = app(RoomAvailabilityService::class);
    $overlappingLoanCheck = $service->checkRoomLoanConflicts(
        room: $room,
        bookingDate: Carbon::parse('2026-12-07'),
        startTime: '08:00',
        endTime: '09:30',
    );
    expect($overlappingLoanCheck['has_conflict'])->toBeTrue()
        ->and($overlappingLoanCheck['conflicts'])->toHaveCount(1);

    $freeLoanCheck = $service->checkRoomLoanConflicts(
        room: $room,
        bookingDate: Carbon::parse('2026-12-07'),
        startTime: '09:00',
        endTime: '11:00',
    );
    expect($freeLoanCheck['has_conflict'])->toBeFalse();
});

it('syncs time_slots idempotently from PengaturanWaktu for days 1 to 6 including break slot', function (): void {
    PengaturanWaktu::query()->delete();
    $settings = PengaturanWaktu::query()->create([
        'durasi_sks' => 50,
        'mulai_pagi' => '07:00',
        'istirahat' => 60,
        'istirahat_mulai' => '12:00',
        'istirahat_selesai' => '13:00',
        'mulai_pagi_jumat' => '07:00',
        'istirahat_mulai_jumat' => '12:00',
        'mulai_siang_jumat' => '13:00',
    ]);

    TimeSlotCalculator::syncTimeSlots($settings);
    $firstCount = TimeSlot::query()->where('is_active', true)->count();

    TimeSlotCalculator::syncTimeSlots($settings);
    $secondCount = TimeSlot::query()->where('is_active', true)->count();

    expect($firstCount)->toBe($secondCount)
        ->and($firstCount)->toBeGreaterThan(0);

    for ($day = 1; $day <= 6; $day++) {
        $daySlots = TimeSlot::query()
            ->where('day_of_week', $day)
            ->where('is_active', true)
            ->orderBy('slot_order')
            ->get();

        expect($daySlots)->not->toBeEmpty()
            ->and($daySlots->where('is_break', true))->toHaveCount(1);
    }
});
