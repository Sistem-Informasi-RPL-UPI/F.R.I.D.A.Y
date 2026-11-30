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
use App\Modules\ScheduleChanges\Notifications\PjAssignmentStatusNotification;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRequirement;
use App\Modules\Scheduling\Models\ScheduleRun;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

/**
 * @return array{
 *     prodi: StudyProgram,
 *     period: AcademicPeriod,
 *     approvedRequirement: ScheduleRequirement,
 *     unscheduledRequirement: ScheduleRequirement,
 *     secondApprovedRequirement: ScheduleRequirement,
 *     admin: User
 * }
 */
function createSchedulingFixtureForPj(): array
{
    $admin = User::factory()->admin()->create();
    $prodi = StudyProgram::query()->create([
        'code' => 'RPL-T',
        'name' => 'Rekayasa Perangkat Lunak Test',
        'degree' => 'S1',
        'color_hex' => '#0101B7',
    ]);

    $period = AcademicPeriod::query()->create([
        'code' => '2026-PJ',
        'name' => 'Ganjil 2026/2027 PJ',
        'semester' => 'ganjil',
        'academic_year' => '2026/2027',
        'start_date' => '2026-09-01',
        'end_date' => '2027-01-31',
        'is_active' => true,
    ]);

    $building = Building::query()->create([
        'code' => 'GD-T',
        'name' => 'Gedung Test',
    ]);

    $room = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'T-101',
        'name' => 'Ruang Test 101',
        'capacity' => 45,
        'room_type' => 'kelas',
        'is_schedulable' => true,
    ]);

    $slot1 = TimeSlot::query()->create([
        'day_of_week' => 1,
        'slot_order' => 1,
        'start_time' => '07:00',
        'end_time' => '07:50',
        'label' => '07:00 - 07:50',
    ]);

    $slot2 = TimeSlot::query()->create([
        'day_of_week' => 2,
        'slot_order' => 1,
        'start_time' => '07:00',
        'end_time' => '07:50',
        'label' => '07:00 - 07:50',
    ]);

    $lecturer = Lecturer::query()->create([
        'study_program_id' => $prodi->id,
        'nip' => '199101012020011099',
        'name' => 'Dr. Budi Santoso',
    ]);

    $course1 = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL401',
        'name' => 'Arsitektur Perangkat Lunak',
        'sks' => 2,
    ]);

    $course2 = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL402',
        'name' => 'Pengujian Perangkat Lunak',
        'sks' => 2,
    ]);

    $course3 = Course::query()->create([
        'study_program_id' => $prodi->id,
        'code' => 'RPL403',
        'name' => 'Manajemen Proyek',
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
        'student_count' => 34,
    ]);

    $approvedRequirement = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $course1->id,
        'lecturer_id' => $lecturer->id,
        'student_class_id' => $classA->id,
    ]);

    $secondApprovedRequirement = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $course2->id,
        'lecturer_id' => $lecturer->id,
        'student_class_id' => $classB->id,
    ]);

    $unscheduledRequirement = ScheduleRequirement::query()->create([
        'academic_period_id' => $period->id,
        'course_id' => $course3->id,
        'lecturer_id' => $lecturer->id,
        'student_class_id' => $classA->id,
    ]);

    $approvedRun = ScheduleRun::query()->create([
        'academic_period_id' => $period->id,
        'generated_by' => $admin->id,
        'status' => 'approved',
        'approved_by' => $admin->id,
        'approved_at' => now(),
    ]);

    ScheduleEntry::query()->create([
        'schedule_run_id' => $approvedRun->id,
        'schedule_requirement_id' => $approvedRequirement->id,
        'room_id' => $room->id,
        'time_slot_id' => $slot1->id,
        'day_of_week' => 1,
        'duration_slots' => 2,
    ]);

    ScheduleEntry::query()->create([
        'schedule_run_id' => $approvedRun->id,
        'schedule_requirement_id' => $secondApprovedRequirement->id,
        'room_id' => $room->id,
        'time_slot_id' => $slot2->id,
        'day_of_week' => 2,
        'duration_slots' => 2,
    ]);

    return [
        'prodi' => $prodi,
        'period' => $period,
        'approvedRequirement' => $approvedRequirement,
        'secondApprovedRequirement' => $secondApprovedRequirement,
        'unscheduledRequirement' => $unscheduledRequirement,
        'admin' => $admin,
    ];
}

it('creates factory users with null role by default and blocks access to role-protected routes', function (): void {
    $userWithoutRole = User::factory()->create();

    expect($userWithoutRole->role)->toBeNull();

    $this->actingAs($userWithoutRole)
        ->getJson('/api/v1/pj/assignment')
        ->assertForbidden()
        ->assertJsonPath('code', 'forbidden');

    $this->actingAs($userWithoutRole)
        ->getJson('/api/v1/admin/pj-assignments')
        ->assertForbidden()
        ->assertJsonPath('code', 'FORBIDDEN');
});

it('enforces role isolation across pj, organisasi, admin, and unauthenticated callers', function (): void {
    $fixture = createSchedulingFixtureForPj();
    $pj = User::factory()->pjMataKuliah()->create(['study_program_id' => $fixture['prodi']->id]);
    $organisasi = User::factory()->organisasi()->create();
    $admin = $fixture['admin'];

    $this->getJson('/api/v1/pj/requirements')->assertUnauthorized();
    $this->getJson('/api/v1/admin/pj-assignments')->assertUnauthorized();

    $this->actingAs($organisasi)
        ->getJson('/api/v1/pj/requirements')
        ->assertForbidden();
    $this->actingAs($organisasi)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['approvedRequirement']->id,
        ])
        ->assertForbidden();
    $this->actingAs($organisasi)
        ->getJson('/api/v1/admin/pj-assignments')
        ->assertForbidden();

    $assignment = PjAssignment::query()->create([
        'user_id' => $pj->id,
        'schedule_requirement_id' => $fixture['approvedRequirement']->id,
        'status' => PjAssignment::STATUS_PENDING,
    ]);

    $this->actingAs($pj)
        ->getJson('/api/v1/admin/pj-assignments')
        ->assertForbidden();
    $this->actingAs($pj)
        ->postJson("/api/v1/admin/pj-assignments/{$assignment->id}/review", [
            'decision' => 'approved',
        ])
        ->assertForbidden();

    $this->actingAs($admin)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['approvedRequirement']->id,
        ])
        ->assertForbidden();

    $this->actingAs($admin)
        ->getJson('/api/v1/admin/pj-assignments')
        ->assertOk()
        ->assertJsonPath('data.0.id', $assignment->id);
});

it('locks PJ name on profile update and returns study program and active assignment in auth/me', function (): void {
    $fixture = createSchedulingFixtureForPj();
    $pj = User::factory()->pjMataKuliah()->create([
        'name' => 'Alya Rahmadani',
        'nim_nip' => '2201024',
        'study_program_id' => $fixture['prodi']->id,
    ]);

    $assignment = PjAssignment::query()->create([
        'user_id' => $pj->id,
        'schedule_requirement_id' => $fixture['approvedRequirement']->id,
        'status' => PjAssignment::STATUS_APPROVED,
    ]);

    $this->actingAs($pj)
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.study_program.code', 'RPL-T')
        ->assertJsonPath('data.active_pj_assignment.id', $assignment->id)
        ->assertJsonPath('data.active_pj_assignment.course_code', 'RPL401')
        ->assertJsonPath('data.active_pj_assignment.lecturer_nip', '199101012020011099');

    $this->actingAs($pj)
        ->patchJson('/api/v1/auth/profile', [
            'name' => 'Nama Baru Tidak Boleh Berubah',
            'phone' => '081234567890',
        ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Alya Rahmadani')
        ->assertJsonPath('data.phone', '081234567890');
});

it('lists only scheduled requirements and validates PJ assignment claim rules', function (): void {
    $fixture = createSchedulingFixtureForPj();
    $pj = User::factory()->pjMataKuliah()->create(['study_program_id' => $fixture['prodi']->id]);

    $requirementsResponse = $this->actingAs($pj)
        ->getJson('/api/v1/pj/requirements')
        ->assertOk();

    $ids = collect($requirementsResponse->json('data'))->pluck('id')->all();
    expect($ids)->toContain($fixture['approvedRequirement']->id)
        ->toContain($fixture['secondApprovedRequirement']->id)
        ->not->toContain($fixture['unscheduledRequirement']->id);

    $this->actingAs($pj)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['unscheduledRequirement']->id,
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'requirement_not_scheduled');

    $this->actingAs($pj)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['approvedRequirement']->id,
            'notes' => 'Siap menjadi PJ kelas 5A',
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'pending')
        ->assertJsonPath('data.schedule_requirement.course.code', 'RPL401');

    $this->actingAs($pj)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['secondApprovedRequirement']->id,
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'pj_assignment_already_exists');
});

it('handles admin rejection with reason, approval, auto-rejection of competing claims, and notifications', function (): void {
    $fixture = createSchedulingFixtureForPj();
    $admin = $fixture['admin'];
    $pj1 = User::factory()->pjMataKuliah()->create(['study_program_id' => $fixture['prodi']->id]);
    $pj2 = User::factory()->pjMataKuliah()->create(['study_program_id' => $fixture['prodi']->id]);
    $pj3 = User::factory()->pjMataKuliah()->create(['study_program_id' => $fixture['prodi']->id]);

    $firstClaimId = $this->actingAs($pj1)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['approvedRequirement']->id,
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($admin)
        ->postJson("/api/v1/admin/pj-assignments/{$firstClaimId}/review", [
            'decision' => 'rejected',
        ])
        ->assertStatus(422);

    $this->actingAs($admin)
        ->postJson("/api/v1/admin/pj-assignments/{$firstClaimId}/review", [
            'decision' => 'rejected',
            'rejection_reason' => 'NIM belum sesuai daftar kelas.',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', 'rejected')
        ->assertJsonPath('data.rejection_reason', 'NIM belum sesuai daftar kelas.');

    expect($pj1->notifications()->where('type', PjAssignmentStatusNotification::class)->count())->toBe(1);

    // PJ1 can claim again after rejection
    $reclaimedId = $this->actingAs($pj1)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['approvedRequirement']->id,
        ])
        ->assertCreated()
        ->json('data.id');

    // Competing pending claim from PJ2 on the same requirement
    $competingClaimId = $this->actingAs($pj2)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['approvedRequirement']->id,
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($admin)
        ->postJson("/api/v1/admin/pj-assignments/{$reclaimedId}/review", [
            'decision' => 'approved',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', 'approved');

    expect(PjAssignment::query()->findOrFail($competingClaimId)->status)->toBe(PjAssignment::STATUS_REJECTED);
    expect($pj1->notifications()->where('type', PjAssignmentStatusNotification::class)->count())->toBe(2);
    expect($pj2->notifications()->where('type', PjAssignmentStatusNotification::class)->count())->toBe(1);

    // Approved PJ cannot claim a second class
    $this->actingAs($pj1)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['secondApprovedRequirement']->id,
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'pj_assignment_already_exists');

    // Already assigned requirement cannot be claimed by PJ3
    $this->actingAs($pj3)
        ->postJson('/api/v1/pj/assignments', [
            'schedule_requirement_id' => $fixture['approvedRequirement']->id,
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'requirement_already_assigned');
});

it('runs DatabaseSeeder idempotently with admin, pj_mata_kuliah, and organisasi roles only', function (): void {
    $this->seed(DatabaseSeeder::class);
    $this->seed(DatabaseSeeder::class);

    expect(User::query()->where('role', 'mahasiswa')->count())->toBe(0);
    expect(User::query()->where('email', 'admin@friday.upi.edu')->value('role'))->toBe('admin');
    expect(User::query()->where('email', 'pj.rpl@friday.upi.edu')->value('role'))->toBe('pj_mata_kuliah');
    expect(User::query()->where('email', 'pj.rpl@friday.upi.edu')->value('study_program_id'))->not->toBeNull();
    expect(User::query()->where('email', 'org.hima@friday.upi.edu')->value('role'))->toBe('organisasi');
});
