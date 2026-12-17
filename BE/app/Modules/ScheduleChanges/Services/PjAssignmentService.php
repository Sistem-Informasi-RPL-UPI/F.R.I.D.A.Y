<?php

namespace App\Modules\ScheduleChanges\Services;

use App\Models\User;
use App\Modules\Academic\Models\AcademicPeriod;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\Penjadwalan\Services\PenjadwalanSchedulingBridge;
use App\Modules\ScheduleChanges\Exceptions\ScheduleChangeDomainException;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Notifications\PjAssignmentStatusNotification;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRequirement;
use App\Modules\Scheduling\Models\ScheduleRun;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PjAssignmentService
{
    public function __construct(
        private readonly PenjadwalanSchedulingBridge $bridge,
    ) {}

    public function claimWithToken(User $user, string $token): PjAssignment
    {
        $assignment = DB::transaction(function () use ($user, $token): PjAssignment {
            $student = User::query()
                ->with('studyProgram')
                ->whereKey($user->id)
                ->lockForUpdate()
                ->firstOrFail();
            if (! $student->hasRole('student') || ! $student->canUseAccount()
                || ! $student->hasVerifiedEmail() || $student->profile_completed_at === null) {
                throw new ScheduleChangeDomainException(
                    'Aktifkan akun dan lengkapi profil untuk menggunakan token mata kuliah.',
                    'student_profile_incomplete',
                    403,
                );
            }

            $course = MataKuliah::query()->where('pjmk_token', $token)->lockForUpdate()->first();
            if ($course === null) {
                throw new ScheduleChangeDomainException('Token mata kuliah tidak valid.', 'invalid_course_token', 422);
            }

            if ($student->studyProgram === null || $student->semester === null) {
                throw new ScheduleChangeDomainException(
                    'Lengkapi Program Studi dan Semester di Pengaturan Akun terlebih dahulu sebelum mengklaim token mata kuliah.',
                    'student_academic_profile_incomplete',
                    422,
                );
            }

            $courseProdiCode = $this->normalizeProdiCode($course->prodi);
            $studentProdiCodes = array_values(array_filter([
                $this->normalizeProdiCode($student->studyProgram->code),
                $this->normalizeProdiCode($student->studyProgram->name),
            ], static fn (string $value): bool => $value !== ''));
            $prodiMatches = $courseProdiCode !== '' && in_array($courseProdiCode, $studentProdiCodes, true);

            $courseSemester = $this->normalizeSemesterNumber($course->semester);
            $studentSemester = (int) $student->semester;
            $semesterMatches = $courseSemester === null || $courseSemester === $studentSemester;

            if (! $prodiMatches && ! $semesterMatches) {
                throw new ScheduleChangeDomainException(
                    "Token ini bukan berasal dari Program Studi dan Semester yang Anda pilih (Prodi {$student->studyProgram->code}, Semester {$studentSemester}).",
                    'course_prodi_and_semester_mismatch',
                    422,
                );
            }

            if (! $prodiMatches) {
                throw new ScheduleChangeDomainException(
                    "Token ini bukan berasal dari Program Studi yang Anda pilih ({$student->studyProgram->code}).",
                    'course_prodi_mismatch',
                    422,
                );
            }

            if (! $semesterMatches) {
                throw new ScheduleChangeDomainException(
                    "Token ini bukan untuk Semester yang Anda pilih (Semester {$studentSemester}).",
                    'course_semester_mismatch',
                    422,
                );
            }

            $existingForCourse = $student->pjAssignments()
                ->where('mata_kuliah_id', $course->id)
                ->where('status', PjAssignment::STATUS_APPROVED)
                ->lockForUpdate()
                ->first();
            if ($existingForCourse !== null) {
                return $existingForCourse->load('mataKuliah');
            }

            if (PjAssignment::query()->where('mata_kuliah_id', $course->id)
                ->where('status', PjAssignment::STATUS_APPROVED)
                ->where('user_id', '!=', $student->id)
                ->whereHas('user')
                ->lockForUpdate()
                ->first(['id']) !== null) {
                throw new ScheduleChangeDomainException(
                    'Kelas ini sudah memiliki PJ.',
                    'requirement_already_assigned',
                    409,
                );
            }

            return $student->pjAssignments()->create([
                'mata_kuliah_id' => $course->id,
                'status' => PjAssignment::STATUS_APPROVED,
            ])->setRelation('mataKuliah', $course);
        });

        if ($assignment->schedule_requirement_id === null && $assignment->mataKuliah !== null) {
            $this->bridge->syncForMataKuliah($assignment->mataKuliah, $user);
            $syncedAssignment = $assignment->fresh(['mataKuliah']);
            if ($syncedAssignment !== null) {
                $syncedAssignment->wasRecentlyCreated = $assignment->wasRecentlyCreated;
                $assignment = $syncedAssignment;
            }
        }

        return $assignment;
    }

    public function release(PjAssignment $assignment): void
    {
        DB::transaction(function () use ($assignment): void {
            if ($assignment->mata_kuliah_id !== null) {
                MataKuliah::query()->whereKey($assignment->mata_kuliah_id)->lockForUpdate()->firstOrFail();
            }

            $lockedAssignment = PjAssignment::query()->whereKey($assignment->id)->lockForUpdate()->firstOrFail();
            if ($lockedAssignment->status !== PjAssignment::STATUS_APPROVED) {
                throw new ScheduleChangeDomainException(
                    'Hanya penugasan PJ aktif yang dapat dilepas.',
                    'invalid_assignment_state',
                    422,
                );
            }

            $lockedAssignment->delete();
        });
    }

    /**
     * List schedule requirements that already belong to an approved schedule run.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function listClaimableRequirements(): Collection
    {
        $activePeriod = AcademicPeriod::query()
            ->where('is_active', true)
            ->first();

        $approvedRunQuery = ScheduleRun::query()
            ->where('status', 'approved')
            ->latest('approved_at')
            ->latest('id');

        if ($activePeriod !== null) {
            $approvedRunQuery->where('academic_period_id', $activePeriod->id);
        }

        $approvedRun = $approvedRunQuery->first();
        if ($approvedRun === null && $activePeriod !== null) {
            $approvedRun = ScheduleRun::query()
                ->where('status', 'approved')
                ->latest('approved_at')
                ->latest('id')
                ->first();
        }

        if ($approvedRun === null) {
            return collect();
        }

        $requirementIds = ScheduleEntry::query()
            ->where('schedule_run_id', $approvedRun->id)
            ->distinct()
            ->pluck('schedule_requirement_id');

        if ($requirementIds->isEmpty()) {
            return collect();
        }

        $requirements = ScheduleRequirement::query()
            ->with(['academicPeriod', 'course.studyProgram', 'lecturer', 'studentClass'])
            ->whereIn('id', $requirementIds)
            ->orderBy('id')
            ->get();

        $approvedAssignments = PjAssignment::query()
            ->with('user:id,name,nim_nip')
            ->whereIn('schedule_requirement_id', $requirementIds)
            ->where('status', PjAssignment::STATUS_APPROVED)
            ->whereHas('user')
            ->get()
            ->keyBy('schedule_requirement_id');

        return $requirements->map(function (ScheduleRequirement $requirement) use ($approvedAssignments): array {
            $approvedAssignment = $approvedAssignments->get($requirement->id);
            $course = $requirement->course;
            $studyProgram = $course?->studyProgram;
            $lecturer = $requirement->lecturer;
            $studentClass = $requirement->studentClass;
            $period = $requirement->academicPeriod;

            return [
                'id' => $requirement->id,
                'academic_period' => $period ? [
                    'id' => $period->id,
                    'code' => $period->code,
                    'name' => $period->name,
                ] : null,
                'course' => $course ? [
                    'id' => $course->id,
                    'code' => $course->code,
                    'name' => $course->name,
                    'sks' => $course->sks,
                    'study_program' => $studyProgram ? [
                        'id' => $studyProgram->id,
                        'code' => $studyProgram->code,
                        'name' => $studyProgram->name,
                    ] : null,
                ] : null,
                'lecturer' => $lecturer ? [
                    'id' => $lecturer->id,
                    'nip' => $lecturer->nip,
                    'name' => $lecturer->name,
                ] : null,
                'student_class' => $studentClass ? [
                    'id' => $studentClass->id,
                    'name' => $studentClass->name,
                    'student_count' => $studentClass->student_count,
                ] : null,
                'has_approved_pj' => $approvedAssignment !== null,
                'approved_pj_name' => $approvedAssignment?->user?->name,
            ];
        })->values();
    }

    public function claim(User $user, int $scheduleRequirementId, ?string $notes = null): PjAssignment
    {
        return DB::transaction(function () use ($user, $scheduleRequirementId, $notes): PjAssignment {
            $lockedUser = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $requirement = ScheduleRequirement::query()->whereKey($scheduleRequirementId)->lockForUpdate()->firstOrFail();

            $approvedRun = ScheduleRun::query()
                ->where('academic_period_id', $requirement->academic_period_id)
                ->where('status', 'approved')
                ->latest('approved_at')
                ->latest('id')
                ->first();

            $isScheduledInApprovedRun = $approvedRun !== null
                && ScheduleEntry::query()
                    ->where('schedule_run_id', $approvedRun->id)
                    ->where('schedule_requirement_id', $requirement->id)
                    ->exists();

            if (! $isScheduledInApprovedRun) {
                throw new ScheduleChangeDomainException(
                    'Mata kuliah dan kelas ini belum memiliki jadwal resmi yang disetujui.',
                    'requirement_not_scheduled',
                    422,
                );
            }

            $userHasActiveAssignment = PjAssignment::query()
                ->where('user_id', $lockedUser->id)
                ->whereIn('status', [PjAssignment::STATUS_PENDING, PjAssignment::STATUS_APPROVED])
                ->exists();

            if ($userHasActiveAssignment) {
                throw new ScheduleChangeDomainException(
                    'Anda sudah memiliki pengajuan atau penugasan PJ aktif.',
                    'pj_assignment_already_exists',
                    422,
                );
            }

            $requirementHasApprovedPj = PjAssignment::query()
                ->where('schedule_requirement_id', $requirement->id)
                ->where('status', PjAssignment::STATUS_APPROVED)
                ->whereHas('user')
                ->exists();

            if ($requirementHasApprovedPj) {
                throw new ScheduleChangeDomainException(
                    'Kelas ini sudah memiliki PJ yang disetujui.',
                    'requirement_already_assigned',
                    422,
                );
            }

            $assignment = PjAssignment::query()->create([
                'user_id' => $lockedUser->id,
                'schedule_requirement_id' => $requirement->id,
                'status' => PjAssignment::STATUS_PENDING,
                'notes' => $notes,
            ]);

            return $this->loadAssignmentRelations($assignment);
        });
    }

    public function review(User $admin, PjAssignment $assignment, string $decision, ?string $rejectionReason = null): PjAssignment
    {
        return DB::transaction(function () use ($admin, $assignment, $decision, $rejectionReason): PjAssignment {
            $lockedAssignment = PjAssignment::query()->whereKey($assignment->id)->lockForUpdate()->firstOrFail();

            if ($lockedAssignment->status !== PjAssignment::STATUS_PENDING) {
                throw new ScheduleChangeDomainException(
                    'Hanya pengajuan PJ berstatus menunggu yang dapat ditinjau.',
                    'invalid_assignment_state',
                    422,
                );
            }

            $requirement = ScheduleRequirement::query()
                ->whereKey($lockedAssignment->schedule_requirement_id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($decision === PjAssignment::STATUS_APPROVED) {
                if (! $lockedAssignment->user()->exists()) {
                    throw new ScheduleChangeDomainException(
                        'Akun pemohon PJ sudah dihapus.',
                        'assignment_user_deleted',
                        422,
                    );
                }

                $existingApproved = PjAssignment::query()
                    ->where('schedule_requirement_id', $requirement->id)
                    ->where('status', PjAssignment::STATUS_APPROVED)
                    ->whereHas('user')
                    ->whereKeyNot($lockedAssignment->id)
                    ->exists();

                if ($existingApproved) {
                    throw new ScheduleChangeDomainException(
                        'Kelas ini sudah memiliki PJ yang disetujui.',
                        'requirement_already_assigned',
                        409,
                    );
                }

                $lockedAssignment->update([
                    'status' => PjAssignment::STATUS_APPROVED,
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => now(),
                    'rejection_reason' => null,
                ]);

                $competingClaims = PjAssignment::query()
                    ->with(['user', 'scheduleRequirement.course', 'scheduleRequirement.studentClass'])
                    ->where('schedule_requirement_id', $requirement->id)
                    ->where('status', PjAssignment::STATUS_PENDING)
                    ->whereKeyNot($lockedAssignment->id)
                    ->get();

                $autoRejectReason = 'Kelas ini sudah memiliki PJ yang disetujui.';

                foreach ($competingClaims as $competingClaim) {
                    $competingClaim->update([
                        'status' => PjAssignment::STATUS_REJECTED,
                        'reviewed_by' => $admin->id,
                        'reviewed_at' => now(),
                        'rejection_reason' => $autoRejectReason,
                    ]);

                    $this->notifyAssignmentResult($competingClaim->fresh([
                        'user',
                        'scheduleRequirement.course',
                        'scheduleRequirement.studentClass',
                    ]));
                }
            } else {
                $lockedAssignment->update([
                    'status' => PjAssignment::STATUS_REJECTED,
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => now(),
                    'rejection_reason' => $rejectionReason,
                ]);
            }

            $loaded = $this->loadAssignmentRelations($lockedAssignment->fresh());
            $this->notifyAssignmentResult($loaded);

            return $loaded;
        });
    }

    private function loadAssignmentRelations(PjAssignment $assignment): PjAssignment
    {
        return $assignment->load([
            'user.studyProgram',
            'reviewer:id,name',
            'scheduleRequirement.academicPeriod',
            'scheduleRequirement.course.studyProgram',
            'scheduleRequirement.lecturer',
            'scheduleRequirement.studentClass',
        ]);
    }

    private function notifyAssignmentResult(PjAssignment $assignment): void
    {
        $user = $assignment->user;
        $requirement = $assignment->scheduleRequirement;
        $course = $requirement?->course;
        $studentClass = $requirement?->studentClass;

        if ($user === null || $course === null || $studentClass === null) {
            return;
        }

        $statusLabel = $assignment->status === PjAssignment::STATUS_APPROVED ? 'disetujui' : 'ditolak';
        $title = "Pengajuan PJ untuk {$course->code} - {$course->name} (Kelas {$studentClass->name}) {$statusLabel}.";

        $user->notify(new PjAssignmentStatusNotification(
            pjAssignmentId: $assignment->id,
            scheduleRequirementId: $assignment->schedule_requirement_id,
            status: $assignment->status,
            courseCode: $course->code,
            courseName: $course->name,
            className: $studentClass->name,
            rejectionReason: $assignment->rejection_reason,
            title: $title,
        ));
    }

    private function normalizeProdiCode(?string $raw): string
    {
        if (! is_string($raw)) {
            return '';
        }

        $compact = preg_replace('/\s+/', '', mb_strtoupper(trim($raw))) ?? '';

        return match ($compact) {
            'TEKKOM', 'TEKOM', 'TEKNIKKOMPUTER' => 'TEKKOM',
            'PMM', 'PENDIDIKANMULTIMEDIA' => 'PMM',
            'RPL', 'REKAYASAPERANGKATLUNAK' => 'RPL',
            'PGSD', 'PENDIDIKANGURUSEKOLAHDASAR' => 'PGSD',
            'PGPAUD', 'PENDIDIKANGURUPENDIDIKANANAKUSIADINI' => 'PGPAUD',
            default => $compact,
        };
    }

    private function normalizeSemesterNumber(?string $raw): ?int
    {
        if (! is_string($raw)) {
            return null;
        }

        if (preg_match('/(\d+)/', trim($raw), $matches) === 1) {
            return (int) $matches[1];
        }

        return null;
    }
}
