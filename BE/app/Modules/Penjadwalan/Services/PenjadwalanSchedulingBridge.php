<?php

namespace App\Modules\Penjadwalan\Services;

use App\Models\User;
use App\Modules\Academic\Models\AcademicPeriod;
use App\Modules\Academic\Models\Course;
use App\Modules\Academic\Models\Lecturer;
use App\Modules\Academic\Models\StudentClass;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\Facilities\Models\Room;
use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRequirement;
use App\Modules\Scheduling\Models\ScheduleRun;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Synchronizes Penjadwalan/Mind Mapping courses and segments into Scheduling and ScheduleChanges tables.
 */
class PenjadwalanSchedulingBridge
{
    public const BRIDGE_SOURCE = 'penjadwalan_bridge';

    private const REQUIREMENT_NOTE_PREFIX = 'penjadwalan_mk:';

    /**
     * Synchronize all scheduled/claimed Penjadwalan courses into the active bridge ScheduleRun.
     */
    public function syncFromPenjadwalan(?User $actor = null): ?ScheduleRun
    {
        if (Room::query()->doesntExist()) {
            return null;
        }

        if (
            JadwalSegmen::query()->doesntExist()
            && PjAssignment::query()->whereNotNull('mata_kuliah_id')->doesntExist()
        ) {
            return null;
        }

        $actorId = $actor?->id
            ?? User::query()->whereIn('role', ['super_admin', 'admin'])->value('id')
            ?? User::query()->value('id');

        if ($actorId === null) {
            return null;
        }

        return DB::transaction(function () use ($actorId): ?ScheduleRun {
            Ruangan::ensureSeeded();

            $settings = PengaturanWaktu::current();
            TimeSlotCalculator::syncTimeSlots($settings);

            $period = $this->resolveOrCreateAcademicPeriod();
            $bridgeRun = $this->resolveOrCreateBridgeRun($period, (int) $actorId);

            $assignedCourseIds = PjAssignment::query()
                ->whereNotNull('mata_kuliah_id')
                ->pluck('mata_kuliah_id')
                ->map(fn (mixed $id): int => (int) $id)
                ->unique()
                ->all();

            $courses = MataKuliah::query()
                ->with('segments')
                ->where(function ($query) use ($assignedCourseIds): void {
                    $query->whereHas('segments');
                    if ($assignedCourseIds !== []) {
                        $query->orWhereIn('id', $assignedCourseIds);
                    }
                })
                ->orderBy('id')
                ->get();

            $lecturersByCode = Dosen::query()->get()->keyBy('kode');
            $ruangansById = Ruangan::query()->get()->keyBy('id');
            $rooms = Room::query()->with('building')->get();
            $timeSlotsByDay = TimeSlot::query()
                ->where('is_active', true)
                ->orderBy('slot_order')
                ->get()
                ->groupBy('day_of_week');

            $keptEntryIds = [];

            foreach ($courses as $mk) {
                $studyProgram = $this->resolveOrCreateStudyProgram((string) $mk->prodi);
                $lecturer = $this->resolveOrCreateLecturer($mk, $studyProgram, $lecturersByCode);
                $course = $this->resolveOrCreateCourse($mk, $studyProgram);
                $studentClass = $this->resolveOrCreateStudentClass($mk, $studyProgram);
                $requirement = $this->syncScheduleRequirement($mk, $period, $course, $lecturer, $studentClass);

                PjAssignment::query()
                    ->where('mata_kuliah_id', $mk->id)
                    ->where(function ($query) use ($requirement): void {
                        $query->whereNull('schedule_requirement_id')
                            ->orWhere('schedule_requirement_id', '!=', $requirement->id);
                    })
                    ->update(['schedule_requirement_id' => $requirement->id]);

                $syncedIds = $this->syncRequirementEntries(
                    $bridgeRun,
                    $requirement,
                    $mk,
                    $settings,
                    $ruangansById,
                    $rooms,
                    $timeSlotsByDay,
                );

                foreach ($syncedIds as $entryId) {
                    $keptEntryIds[] = $entryId;
                }
            }

            $staleQuery = ScheduleEntry::query()->where('schedule_run_id', $bridgeRun->id);
            if ($keptEntryIds !== []) {
                $staleQuery->whereNotIn('id', $keptEntryIds);
            }
            $staleQuery->delete();

            $bridgeRun->update([
                'academic_period_id' => $period->id,
                'summary' => [
                    'source' => self::BRIDGE_SOURCE,
                    'synced_entries' => count($keptEntryIds),
                    'synced_at' => now()->toIso8601String(),
                ],
            ]);

            return $bridgeRun->fresh();
        });
    }

    /**
     * Synchronize a specific Penjadwalan `MataKuliah` into the bridge ScheduleRun.
     */
    public function syncForMataKuliah(MataKuliah $mk, ?User $actor = null): ?ScheduleRun
    {
        return $this->syncFromPenjadwalan($actor);
    }

    /**
     * Propagate an approved permanent `ScheduleChange` back into Penjadwalan `jadwal_segmen`.
     */
    public function applyApprovedPermanentChange(ScheduleChange $change): void
    {
        if (
            $change->change_type !== ScheduleChange::TYPE_PERMANENT
            || $change->status !== ScheduleChange::STATUS_APPROVED
        ) {
            return;
        }

        $requirement = $change->scheduleRequirement
            ?? ScheduleRequirement::query()->find($change->schedule_requirement_id);

        if (
            $requirement === null
            || ! is_string($requirement->notes)
            || ! str_starts_with($requirement->notes, self::REQUIREMENT_NOTE_PREFIX)
        ) {
            return;
        }

        $mkId = (int) substr($requirement->notes, strlen(self::REQUIREMENT_NOTE_PREFIX));
        if ($mkId <= 0) {
            return;
        }

        $mk = MataKuliah::query()->with('segments')->find($mkId);
        if ($mk === null || $mk->segments->isEmpty()) {
            return;
        }

        $dayName = TimeSlotCalculator::DAY_MAP[(int) $change->target_day_of_week] ?? null;
        if ($dayName === null) {
            return;
        }

        $targetRoom = Room::query()->find($change->target_room_id);
        if ($targetRoom === null) {
            return;
        }

        $candidates = $this->normalizeRoomCodeCandidates($targetRoom->short_code, $targetRoom->code);
        if ($candidates === []) {
            return;
        }

        $ruangan = Ruangan::query()
            ->get(['id', 'kode'])
            ->first(fn (Ruangan $r): bool => in_array(mb_strtoupper(trim((string) $r->kode)), $candidates, true));

        if ($ruangan === null) {
            return;
        }

        $segments = $mk->segments
            ->sortBy(fn (JadwalSegmen $seg): array => [$seg->segmen_ke, $seg->id])
            ->values();

        $entry = $change->scheduleEntry ?? ScheduleEntry::query()->find($change->schedule_entry_id);
        $targetSegment = null;

        if ($entry !== null) {
            $orderedIds = ScheduleEntry::query()
                ->where('schedule_run_id', $entry->schedule_run_id)
                ->where('schedule_requirement_id', $entry->schedule_requirement_id)
                ->orderBy('id')
                ->pluck('id')
                ->values();

            $idx = $orderedIds->search($entry->id);
            if ($idx !== false && $segments->get($idx) !== null) {
                $targetSegment = $segments->get($idx);
            }
        }

        $targetSegment ??= $segments->first();
        if ($targetSegment === null) {
            return;
        }

        $settings = PengaturanWaktu::current();
        $daySlots = TimeSlotCalculator::buildDaySlots($dayName, $settings);
        $startMin = TimeSlotCalculator::timeToMinutes(substr((string) $change->target_start_time, 0, 5));
        $endMin = TimeSlotCalculator::timeToMinutes(substr((string) $change->target_end_time, 0, 5));

        $overlapping = array_values(array_filter(
            $daySlots,
            fn (array $slot): bool => TimeSlotCalculator::timeToMinutes((string) $slot['startTime']) < $endMin
                && TimeSlotCalculator::timeToMinutes((string) $slot['endTime']) > $startMin,
        ));

        $nonBreak = array_values(array_filter(
            $overlapping,
            fn (array $slot): bool => ! $slot['isBreak'] && $slot['pos'] !== null,
        ));
        $breakSlots = array_values(array_filter(
            $overlapping,
            fn (array $slot): bool => (bool) $slot['isBreak'],
        ));

        if ($nonBreak !== []) {
            $firstOverlapping = $overlapping[0];
            $posAwal = ! empty($firstOverlapping['isBreak']) ? 0 : (int) $nonBreak[0]['pos'];
            $includeBreak = count($breakSlots) > 0;
            $panjang = $includeBreak ? max(1, count($overlapping)) : max(1, count($nonBreak));
        } else {
            $posAwal = 1;
            $panjang = max(1, (int) $targetSegment->panjang);
            $includeBreak = false;
        }

        $targetSegment->update([
            'hari' => $dayName,
            'ruangan_id' => $ruangan->id,
            'pos_awal' => $posAwal,
            'panjang' => $panjang,
            'include_break' => $includeBreak,
        ]);
    }

    private function resolveOrCreateAcademicPeriod(): AcademicPeriod
    {
        $existing = AcademicPeriod::query()->where('is_active', true)->first()
            ?? AcademicPeriod::query()->latest('id')->first();

        if ($existing !== null) {
            return $existing;
        }

        return AcademicPeriod::query()->create([
            'code' => '2026-1',
            'name' => 'Periode Akademik Aktif',
            'semester' => 'ganjil',
            'academic_year' => '2026/2027',
            'start_date' => now()->subMonths(6)->toDateString(),
            'end_date' => now()->addMonths(6)->toDateString(),
            'is_active' => true,
        ]);
    }

    private function resolveOrCreateBridgeRun(AcademicPeriod $period, int $actorId): ScheduleRun
    {
        $existing = ScheduleRun::query()
            ->where('status', 'approved')
            ->orderByDesc('id')
            ->get()
            ->first(fn (ScheduleRun $run): bool => ($run->summary['source'] ?? null) === self::BRIDGE_SOURCE);

        if ($existing !== null) {
            return $existing;
        }

        return ScheduleRun::query()->create([
            'academic_period_id' => $period->id,
            'generated_by' => $actorId,
            'status' => 'approved',
            'hard_conflicts_count' => 0,
            'soft_score' => 100,
            'approved_by' => $actorId,
            'approved_at' => now(),
            'summary' => [
                'source' => self::BRIDGE_SOURCE,
            ],
        ]);
    }

    private function resolveOrCreateStudyProgram(string $rawProdi): StudyProgram
    {
        $trimmed = trim($rawProdi);
        $upper = mb_strtoupper($trimmed);

        $code = match ($upper) {
            'TEKNIK KOMPUTER' => 'TEKKOM',
            '' => 'UMUM',
            default => mb_substr(preg_replace('/\s+/', '', $upper) ?: 'UMUM', 0, 16),
        };

        $existing = StudyProgram::query()
            ->whereRaw('UPPER(code) = ?', [$code])
            ->first();

        if ($existing !== null) {
            return $existing;
        }

        return StudyProgram::query()->create([
            'code' => $code,
            'name' => mb_substr($trimmed !== '' ? $trimmed : $code, 0, 120),
            'degree' => 'S1',
            'color_hex' => '#0101B7',
        ]);
    }

    /**
     * @param  Collection<string, Dosen>  $lecturersByCode
     */
    private function resolveOrCreateLecturer(
        MataKuliah $mk,
        StudyProgram $studyProgram,
        Collection $lecturersByCode,
    ): Lecturer {
        $effectiveCodes = $mk->getEffectiveDosenCodes();
        $primaryCode = $effectiveCodes[0] ?? null;

        $nip = mb_substr($primaryCode !== null && trim($primaryCode) !== '' ? trim($primaryCode) : 'TBD-PENJADWALAN', 0, 32);

        $names = collect($effectiveCodes)
            ->map(fn (string $code): string => $lecturersByCode->get($code)?->nama ?? $code)
            ->filter(fn (string $name): bool => trim($name) !== '')
            ->values()
            ->all();

        $resolvedName = $names !== []
            ? implode(' / ', $names)
            : (trim((string) ($mk->raw_dosen_1 ?? '')) ?: 'Tim Pengampu');

        return Lecturer::query()->updateOrCreate(
            ['nip' => $nip],
            [
                'name' => mb_substr($resolvedName, 0, 120),
                'study_program_id' => $studyProgram->id,
                'is_active' => true,
            ],
        );
    }

    private function resolveOrCreateCourse(MataKuliah $mk, StudyProgram $studyProgram): Course
    {
        $rawCode = mb_strtoupper(trim((string) $mk->kode));
        $courseName = mb_substr(trim((string) $mk->nama) ?: "Mata Kuliah {$mk->id}", 0, 150);

        $preferredCode = ($rawCode !== '' && $rawCode !== '[DATA BELUM TERSEDIA]')
            ? mb_substr($rawCode, 0, 24)
            : null;

        $courseCode = "MK-{$mk->id}";
        if ($preferredCode !== null) {
            $existingByCode = Course::query()->where('code', $preferredCode)->first();
            if (
                $existingByCode === null
                || ($existingByCode->study_program_id === $studyProgram->id && $existingByCode->name === $courseName)
            ) {
                $courseCode = $preferredCode;
            }
        }

        $semesterDigits = preg_replace('/\D+/', '', (string) $mk->semester);
        $semesterLevel = max(1, min(14, (int) ($semesterDigits !== '' ? $semesterDigits : 1)));

        return Course::query()->updateOrCreate(
            ['code' => $courseCode],
            [
                'study_program_id' => $studyProgram->id,
                'name' => $courseName,
                'sks' => max(1, min(255, (int) $mk->sks)),
                'semester_level' => $semesterLevel,
                'requires_lab' => str_contains(mb_strtolower((string) $mk->kebutuhan_ruang), 'lab'),
            ],
        );
    }

    private function resolveOrCreateStudentClass(MataKuliah $mk, StudyProgram $studyProgram): StudentClass
    {
        $semesterText = trim((string) $mk->semester);
        $kelasText = trim((string) $mk->kelas);

        if ($semesterText !== '' && $kelasText !== '' && ! str_starts_with(mb_strtoupper($kelasText), mb_strtoupper($semesterText))) {
            $className = "{$semesterText}{$kelasText}";
        } else {
            $className = $kelasText !== '' ? $kelasText : ($semesterText !== '' ? $semesterText : 'A');
        }

        return StudentClass::query()->firstOrCreate(
            [
                'study_program_id' => $studyProgram->id,
                'name' => mb_substr($className, 0, 32),
                'cohort_year' => 2026,
            ],
            [
                'student_count' => 30,
            ],
        );
    }

    private function syncScheduleRequirement(
        MataKuliah $mk,
        AcademicPeriod $period,
        Course $course,
        Lecturer $lecturer,
        StudentClass $studentClass,
    ): ScheduleRequirement {
        $noteKey = self::REQUIREMENT_NOTE_PREFIX.$mk->id;
        $firstSegLen = (int) ($mk->segments->first()?->panjang ?? 0);

        $attributes = [
            'academic_period_id' => $period->id,
            'course_id' => $course->id,
            'lecturer_id' => $lecturer->id,
            'student_class_id' => $studentClass->id,
            'preferred_room_type' => $course->requires_lab ? 'lab' : 'kelas',
            'required_capacity' => 30,
            'sessions_per_week' => max(1, $mk->segments->count()),
            'duration_slots' => max(1, $firstSegLen > 0 ? $firstSegLen : max(1, (int) $mk->sks)),
            'notes' => $noteKey,
        ];

        $existing = ScheduleRequirement::query()->where('notes', $noteKey)->first();
        if ($existing !== null) {
            $existing->update($attributes);

            return $existing;
        }

        return ScheduleRequirement::query()->create($attributes);
    }

    /**
     * Synchronize ScheduleEntry rows for a requirement in place so existing ScheduleChange links remain intact.
     *
     * @param  Collection<int, Ruangan>  $ruangansById
     * @param  Collection<int, Room>  $rooms
     * @param  Collection<int, Collection<int, TimeSlot>>  $timeSlotsByDay
     * @return list<int>
     */
    private function syncRequirementEntries(
        ScheduleRun $bridgeRun,
        ScheduleRequirement $requirement,
        MataKuliah $mk,
        PengaturanWaktu $settings,
        Collection $ruangansById,
        Collection $rooms,
        Collection $timeSlotsByDay,
    ): array {
        $dayNumbers = array_flip(array_map('mb_strtoupper', TimeSlotCalculator::DAY_MAP));

        $existingEntries = ScheduleEntry::query()
            ->where('schedule_run_id', $bridgeRun->id)
            ->where('schedule_requirement_id', $requirement->id)
            ->orderBy('id')
            ->get()
            ->values();

        $segments = $mk->segments
            ->sortBy(fn (JadwalSegmen $seg): array => [$seg->segmen_ke, $seg->id])
            ->values();

        $keptIds = [];
        $entryIndex = 0;

        foreach ($segments as $seg) {
            /** @var Ruangan|null $ruangan */
            $ruangan = $ruangansById->get($seg->ruangan_id);
            if ($ruangan === null) {
                continue;
            }

            $room = $this->resolveRoomForRuangan($ruangan, $rooms);
            if ($room === null) {
                continue;
            }

            $dayUpper = mb_strtoupper(trim((string) $seg->hari));
            $dayOfWeek = $dayNumbers[$dayUpper] ?? null;
            if ($dayOfWeek === null) {
                continue;
            }

            /** @var Collection<int, TimeSlot>|null $daySlots */
            $daySlots = $timeSlotsByDay->get($dayOfWeek);
            if ($daySlots === null || $daySlots->isEmpty()) {
                continue;
            }

            $range = TimeSlotCalculator::getSegmentTimeRange(
                $seg->hari,
                $seg->pos_awal,
                $seg->panjang,
                $settings,
                (bool) $seg->include_break,
            );

            $startTimeTarget = $range['startTime'].':00';
            $endTimeTarget = $range['endTime'].':00';

            /** @var TimeSlot|null $startSlot */
            $startSlot = $daySlots->first(fn (TimeSlot $slot): bool => (string) $slot->start_time === $startTimeTarget)
                ?? $daySlots->first(fn (TimeSlot $slot): bool => (int) $slot->slot_order === (int) $seg->pos_awal);

            if ($startSlot === null) {
                continue;
            }

            /** @var TimeSlot|null $endSlot */
            $endSlot = $daySlots->first(fn (TimeSlot $slot): bool => (string) $slot->end_time === $endTimeTarget);
            $durationSlots = $endSlot !== null
                ? max(1, (int) $endSlot->slot_order - (int) $startSlot->slot_order + 1)
                : max(1, (int) $seg->panjang);

            $entryPayload = [
                'schedule_run_id' => $bridgeRun->id,
                'schedule_requirement_id' => $requirement->id,
                'room_id' => $room->id,
                'time_slot_id' => $startSlot->id,
                'day_of_week' => $dayOfWeek,
                'duration_slots' => $durationSlots,
            ];

            /** @var ScheduleEntry|null $existing */
            $existing = $existingEntries->get($entryIndex);
            $entryIndex++;

            if ($existing !== null) {
                $existing->update($entryPayload);
                $this->supersedeConflictingPermanentChanges(
                    $existing,
                    $room->id,
                    $dayOfWeek,
                    $startTimeTarget,
                    $endTimeTarget,
                );
                $keptIds[] = $existing->id;
            } else {
                $created = ScheduleEntry::query()->create($entryPayload);
                $keptIds[] = $created->id;
            }
        }

        if ($existingEntries->count() > $entryIndex) {
            $surplusIds = $existingEntries->slice($entryIndex)->pluck('id')->all();
            if ($surplusIds !== []) {
                ScheduleEntry::query()->whereIn('id', $surplusIds)->delete();
            }
        }

        return $keptIds;
    }

    /**
     * Close stale approved permanent ScheduleChange overrides when Admin manually moves
     * or regenerates a ScheduleEntry to a different room/day/time on Peta Jadwal.
     * Preserves the approved record for audit/history while preventing it from overriding
     * the newly synced ScheduleEntry on user-side schedules and room timelines.
     */
    private function supersedeConflictingPermanentChanges(
        ScheduleEntry $entry,
        int $roomId,
        int $dayOfWeek,
        string $startTimeTarget,
        string $endTimeTarget,
    ): void {
        $nowJakarta = now('Asia/Jakarta');
        $today = $nowJakarta->toDateString();
        $yesterday = $nowJakarta->copy()->subDay()->toDateString();
        $targetStartShort = substr($startTimeTarget, 0, 5);
        $targetEndShort = substr($endTimeTarget, 0, 5);

        $activePermanentChanges = ScheduleChange::query()
            ->where('schedule_entry_id', $entry->id)
            ->where('change_type', ScheduleChange::TYPE_PERMANENT)
            ->where('status', ScheduleChange::STATUS_APPROVED)
            ->where(function ($query) use ($today): void {
                $query->whereNull('effective_until')
                    ->orWhereDate('effective_until', '>=', $today);
            })
            ->get();

        foreach ($activePermanentChanges as $change) {
            $changeStartShort = substr((string) $change->target_start_time, 0, 5);
            $changeEndShort = substr((string) $change->target_end_time, 0, 5);

            $sameSlot = (int) $change->target_room_id === $roomId
                && (int) $change->target_day_of_week === $dayOfWeek
                && $changeStartShort === $targetStartShort
                && $changeEndShort === $targetEndShort;

            if ($sameSlot) {
                continue;
            }

            $change->update([
                'effective_until' => $yesterday,
            ]);
        }
    }

    /**
     * @param  Collection<int, Room>  $rooms
     */
    private function resolveRoomForRuangan(Ruangan $ruangan, Collection $rooms): ?Room
    {
        $target = mb_strtoupper(trim((string) $ruangan->kode));
        if ($target === '') {
            return null;
        }

        return $rooms->first(function (Room $room) use ($target): bool {
            $candidates = $this->normalizeRoomCodeCandidates($room->short_code, $room->code);

            return in_array($target, $candidates, true);
        });
    }

    /**
     * @return list<string>
     */
    private function normalizeRoomCodeCandidates(?string ...$rawCodes): array
    {
        $candidates = [];

        foreach ($rawCodes as $raw) {
            if (! is_string($raw)) {
                continue;
            }

            $upper = mb_strtoupper(trim($raw));
            if ($upper === '') {
                continue;
            }

            $candidates[] = $upper;

            if (preg_match('/^([A-Z])\.0?(\d+)\.(\d+)$/', $upper, $matches) === 1) {
                $candidates[] = "{$matches[1]}{$matches[2]}.{$matches[3]}";
            } elseif (preg_match('/^20\.4([A-Z])\.0?(\d+)\.(\d+)$/', $upper, $matches) === 1) {
                $candidates[] = "{$matches[1]}{$matches[2]}.{$matches[3]}";
            }
        }

        return array_values(array_unique($candidates));
    }
}
