<?php

namespace App\Modules\ScheduleChanges\Services;

use App\Models\User;
use App\Modules\Academic\Models\AcademicPeriod;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\ScheduleChanges\Exceptions\ScheduleChangeDomainException;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRun;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

class RoomAvailabilityService
{
    public const DAY_NAMES = [
        1 => 'Senin',
        2 => 'Selasa',
        3 => 'Rabu',
        4 => 'Kamis',
        5 => 'Jumat',
        6 => 'Sabtu',
        7 => 'Minggu',
    ];

    public function normalizeTime(string $time): string
    {
        $trimmed = trim($time);
        if (strlen($trimmed) === 5) {
            return $trimmed.':00';
        }

        return substr($trimmed, 0, 8);
    }

    public function formatShortTime(string $time): string
    {
        return substr($this->normalizeTime($time), 0, 5);
    }

    public function timesOverlap(string $startA, string $endA, string $startB, string $endB): bool
    {
        $a1 = $this->normalizeTime($startA);
        $a2 = $this->normalizeTime($endA);
        $b1 = $this->normalizeTime($startB);
        $b2 = $this->normalizeTime($endB);

        return $a1 < $b2 && $a2 > $b1;
    }

    /**
     * Resolve start_time and end_time (HH:MM:SS) for a generated ScheduleEntry.
     *
     * @param  Collection<int, Collection<int, TimeSlot>>|null  $timeSlotsByDay
     * @return array{start_time: string, end_time: string}
     */
    public function resolveEntryTimeRange(ScheduleEntry $entry, ?Collection $timeSlotsByDay = null): array
    {
        $entry->loadMissing('timeSlot');
        $startSlot = $entry->timeSlot;

        $startTime = $this->normalizeTime((string) $startSlot->start_time);
        $duration = max(1, (int) $entry->duration_slots);
        $endOrder = $startSlot->slot_order + $duration - 1;

        $endSlot = $timeSlotsByDay !== null
            ? $timeSlotsByDay->get($entry->day_of_week)?->get($endOrder)
            : TimeSlot::query()
                ->where('day_of_week', $entry->day_of_week)
                ->where('slot_order', $endOrder)
                ->first();

        if ($endSlot !== null) {
            $endTime = $this->normalizeTime((string) $endSlot->end_time);
        } else {
            $endTime = Carbon::createFromFormat('H:i:s', $startTime)
                ->addMinutes(50 * $duration)
                ->format('H:i:s');
        }

        return [
            'start_time' => $startTime,
            'end_time' => $endTime,
        ];
    }

    public function resolveApprovedRun(?CarbonInterface $date = null, ?int $academicPeriodId = null): ?ScheduleRun
    {
        if ($academicPeriodId !== null) {
            return ScheduleRun::query()
                ->with('academicPeriod')
                ->where('academic_period_id', $academicPeriodId)
                ->where('status', 'approved')
                ->latest('approved_at')
                ->latest('id')
                ->first();
        }

        if ($date !== null) {
            $dateString = $date->toDateString();
            $period = AcademicPeriod::query()
                ->whereDate('start_date', '<=', $dateString)
                ->whereDate('end_date', '>=', $dateString)
                ->orderByDesc('is_active')
                ->orderByDesc('start_date')
                ->first();

            if ($period === null) {
                return null;
            }

            return ScheduleRun::query()
                ->with('academicPeriod')
                ->where('academic_period_id', $period->id)
                ->where('status', 'approved')
                ->latest('approved_at')
                ->latest('id')
                ->first();
        }

        $activePeriod = AcademicPeriod::query()
            ->where('is_active', true)
            ->orderByDesc('start_date')
            ->first();

        if ($activePeriod !== null) {
            $run = ScheduleRun::query()
                ->with('academicPeriod')
                ->where('academic_period_id', $activePeriod->id)
                ->where('status', 'approved')
                ->latest('approved_at')
                ->latest('id')
                ->first();

            if ($run !== null) {
                return $run;
            }
        }

        return ScheduleRun::query()
            ->with('academicPeriod')
            ->where('status', 'approved')
            ->latest('approved_at')
            ->latest('id')
            ->first();
    }

    /**
     * Build effective schedule blocks for a room on a specific date.
     *
     * @return array<string, mixed>
     */
    public function getRoomScheduleForDate(
        Room $room,
        CarbonInterface|string $date,
        ?int $ignoreScheduleChangeId = null,
        ?int $ignoreRoomLoanId = null,
        ?int $ignoreScheduleEntryId = null,
        bool $includeOrganizationLoans = true,
    ): array {
        $dateObj = $date instanceof CarbonInterface ? $date->copy()->startOfDay() : Carbon::parse($date)->startOfDay();
        $dateString = $dateObj->toDateString();
        $dayOfWeek = $dateObj->dayOfWeekIso;

        $approvedRun = $this->resolveApprovedRun($dateObj);
        $timeSlotsByDay = $this->loadActiveTimeSlotsByDay();
        $daySlots = $timeSlotsByDay->get($dayOfWeek)?->values() ?? collect();

        if ($daySlots->isEmpty() && $timeSlotsByDay->isEmpty() && $dayOfWeek >= 1 && $dayOfWeek <= 6) {
            $daySlots = $this->buildFallbackTimeSlotsForDay($dayOfWeek);
        }

        $blocks = [];

        if ($approvedRun !== null) {
            $entries = $this->loadApprovedRunEntries($approvedRun);
            $changes = $this->loadRunScheduleChanges($entries->pluck('id'), $ignoreScheduleChangeId);

            $effectivePermanentByEntry = $changes
                ->filter(fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_PERMANENT
                    && $c->status === ScheduleChange::STATUS_APPROVED
                    && $c->effective_from !== null
                    && $c->effective_from->toDateString() <= $dateString
                    && ($c->effective_until === null || $c->effective_until->toDateString() >= $dateString))
                ->sortByDesc(fn (ScheduleChange $c): string => sprintf('%s-%010d', $c->effective_from?->toDateString() ?? '', $c->id))
                ->groupBy('schedule_entry_id')
                ->map(fn (Collection $group): ScheduleChange => $group->first());

            foreach ($entries as $entry) {
                if ($ignoreScheduleEntryId !== null && $entry->id === $ignoreScheduleEntryId) {
                    continue;
                }

                /** @var ScheduleChange|null $effectivePermanent */
                $effectivePermanent = $effectivePermanentByEntry->get($entry->id);

                if ($effectivePermanent !== null) {
                    if ($effectivePermanent->is_merge_request) {
                        continue;
                    }

                    $targetRoomId = $effectivePermanent->target_room_id;
                    $targetDay = $effectivePermanent->target_day_of_week;
                    $startFull = $this->normalizeTime($effectivePermanent->target_start_time);
                    $endFull = $this->normalizeTime($effectivePermanent->target_end_time);
                    $changeId = $effectivePermanent->id;
                } else {
                    $range = $this->resolveEntryTimeRange($entry, $timeSlotsByDay);
                    $targetRoomId = $entry->room_id;
                    $targetDay = $entry->day_of_week;
                    $startFull = $range['start_time'];
                    $endFull = $range['end_time'];
                    $changeId = null;
                }

                if ($targetRoomId === $room->id && $targetDay === $dayOfWeek) {
                    $blocks[] = $this->buildPermanentEntryBlock(
                        entry: $entry,
                        startFull: $startFull,
                        endFull: $endFull,
                        scheduleChangeId: $changeId,
                    );
                }
            }

            $permanentMergeApproved = $changes->filter(
                fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_PERMANENT
                    && $c->status === ScheduleChange::STATUS_APPROVED
                    && $c->is_merge_request
                    && ($ignoreScheduleEntryId === null || $c->schedule_entry_id !== $ignoreScheduleEntryId)
                    && $c->target_room_id === $room->id
                    && $c->target_day_of_week === $dayOfWeek
                    && $c->effective_from !== null
                    && $c->effective_from->toDateString() <= $dateString
                    && ($c->effective_until === null || $c->effective_until->toDateString() >= $dateString),
            );

            foreach ($permanentMergeApproved as $mergeChange) {
                $blocks = $this->applyMergeBlock($blocks, $mergeChange, $timeSlotsByDay);
            }

            $permanentPending = $changes->filter(
                fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_PERMANENT
                    && $c->status === ScheduleChange::STATUS_PENDING
                    && ! $c->is_merge_request
                    && ($ignoreScheduleEntryId === null || $c->schedule_entry_id !== $ignoreScheduleEntryId)
                    && $c->target_room_id === $room->id
                    && $c->target_day_of_week === $dayOfWeek,
            );

            foreach ($permanentPending as $pendingChange) {
                $blocks[] = $this->buildChangeBlock($pendingChange, 'pending', $timeSlotsByDay);
            }

            $temporaryApproved = $changes->filter(
                fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_TEMPORARY
                    && $c->status === ScheduleChange::STATUS_APPROVED
                    && $c->target_room_id === $room->id
                    && $c->target_date?->toDateString() === $dateString,
            );

            foreach ($temporaryApproved as $tempChange) {
                if ($tempChange->is_merge_request) {
                    $blocks = $this->applyMergeBlock($blocks, $tempChange, $timeSlotsByDay);
                } else {
                    $blocks[] = $this->buildChangeBlock($tempChange, 'temporary', $timeSlotsByDay);
                }
            }

            $temporaryPending = $changes->filter(
                fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_TEMPORARY
                    && $c->status === ScheduleChange::STATUS_PENDING
                    && ! $c->is_merge_request
                    && $c->target_room_id === $room->id
                    && $c->target_date?->toDateString() === $dateString,
            );

            foreach ($temporaryPending as $tempPending) {
                $blocks[] = $this->buildChangeBlock($tempPending, 'pending', $timeSlotsByDay);
            }
        } else {
            $blocks = array_merge($blocks, $this->loadPenjadwalanBlocksForRoomAndDay($room, $dayOfWeek));
        }

        if ($includeOrganizationLoans) {
            foreach ($this->loadHoldingRoomLoansForDate($room->id, $dateString, $ignoreRoomLoanId) as $roomLoan) {
                $blocks[] = $this->buildOrganizationLoanBlock($roomLoan, $dateString);
            }
        }

        return $this->formatRoomAvailabilityResponse(
            room: $room,
            mode: 'date',
            date: $dateString,
            dayOfWeek: $dayOfWeek,
            approvedRun: $approvedRun,
            daySlots: $daySlots,
            blocks: $this->sortBlocks($blocks),
        );
    }

    /**
     * Build effective weekly schedule blocks for a room on a day_of_week (used by permanent moves).
     *
     * @return array<string, mixed>
     */
    public function getRoomScheduleForDayOfWeek(
        Room $room,
        int $dayOfWeek,
        ?CarbonInterface $referenceDate = null,
        ?int $ignoreScheduleChangeId = null,
        ?int $ignoreRoomLoanId = null,
        ?int $ignoreScheduleEntryId = null,
        bool $includeOrganizationLoans = true,
    ): array {
        $refDate = ($referenceDate ?? now())->copy()->startOfDay();
        $refDateString = $refDate->toDateString();

        $approvedRun = $this->resolveApprovedRun(null);
        $timeSlotsByDay = $this->loadActiveTimeSlotsByDay();
        $daySlots = $timeSlotsByDay->get($dayOfWeek)?->values() ?? collect();

        if ($daySlots->isEmpty() && $timeSlotsByDay->isEmpty() && $dayOfWeek >= 1 && $dayOfWeek <= 6) {
            $daySlots = $this->buildFallbackTimeSlotsForDay($dayOfWeek);
        }

        $blocks = [];

        if ($approvedRun !== null) {
            $entries = $this->loadApprovedRunEntries($approvedRun);
            $changes = $this->loadRunScheduleChanges($entries->pluck('id'), $ignoreScheduleChangeId);

            $effectivePermanentByEntry = $changes
                ->filter(fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_PERMANENT
                    && $c->status === ScheduleChange::STATUS_APPROVED
                    && ($c->effective_from === null || $c->effective_from->toDateString() <= $refDateString)
                    && ($c->effective_until === null || $c->effective_until->toDateString() >= $refDateString))
                ->sortByDesc(fn (ScheduleChange $c): string => sprintf('%s-%010d', $c->effective_from?->toDateString() ?? '', $c->id))
                ->groupBy('schedule_entry_id')
                ->map(fn (Collection $group): ScheduleChange => $group->first());

            foreach ($entries as $entry) {
                if ($ignoreScheduleEntryId !== null && $entry->id === $ignoreScheduleEntryId) {
                    continue;
                }

                /** @var ScheduleChange|null $effectivePermanent */
                $effectivePermanent = $effectivePermanentByEntry->get($entry->id);

                if ($effectivePermanent !== null) {
                    if ($effectivePermanent->is_merge_request) {
                        continue;
                    }

                    $targetRoomId = $effectivePermanent->target_room_id;
                    $targetDay = $effectivePermanent->target_day_of_week;
                    $startFull = $this->normalizeTime($effectivePermanent->target_start_time);
                    $endFull = $this->normalizeTime($effectivePermanent->target_end_time);
                    $changeId = $effectivePermanent->id;
                } else {
                    $range = $this->resolveEntryTimeRange($entry, $timeSlotsByDay);
                    $targetRoomId = $entry->room_id;
                    $targetDay = $entry->day_of_week;
                    $startFull = $range['start_time'];
                    $endFull = $range['end_time'];
                    $changeId = null;
                }

                if ($targetRoomId === $room->id && $targetDay === $dayOfWeek) {
                    $blocks[] = $this->buildPermanentEntryBlock(
                        entry: $entry,
                        startFull: $startFull,
                        endFull: $endFull,
                        scheduleChangeId: $changeId,
                    );
                }
            }

            $permanentMergeApproved = $changes->filter(
                fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_PERMANENT
                    && $c->status === ScheduleChange::STATUS_APPROVED
                    && $c->is_merge_request
                    && ($ignoreScheduleEntryId === null || $c->schedule_entry_id !== $ignoreScheduleEntryId)
                    && $c->target_room_id === $room->id
                    && $c->target_day_of_week === $dayOfWeek
                    && ($c->effective_from === null || $c->effective_from->toDateString() <= $refDateString)
                    && ($c->effective_until === null || $c->effective_until->toDateString() >= $refDateString),
            );

            foreach ($permanentMergeApproved as $mergeChange) {
                $blocks = $this->applyMergeBlock($blocks, $mergeChange, $timeSlotsByDay);
            }

            $permanentPending = $changes->filter(
                fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_PERMANENT
                    && $c->status === ScheduleChange::STATUS_PENDING
                    && ! $c->is_merge_request
                    && ($ignoreScheduleEntryId === null || $c->schedule_entry_id !== $ignoreScheduleEntryId)
                    && $c->target_room_id === $room->id
                    && $c->target_day_of_week === $dayOfWeek,
            );

            foreach ($permanentPending as $pendingChange) {
                $blocks[] = $this->buildChangeBlock($pendingChange, 'pending', $timeSlotsByDay);
            }

            $upcomingTemporary = $changes->filter(
                fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_TEMPORARY
                    && in_array($c->status, [ScheduleChange::STATUS_PENDING, ScheduleChange::STATUS_APPROVED], true)
                    && ! ($c->status === ScheduleChange::STATUS_PENDING && $c->is_merge_request)
                    && $c->target_room_id === $room->id
                    && $c->target_day_of_week === $dayOfWeek
                    && $c->target_date !== null
                    && $c->target_date->toDateString() >= $refDateString,
            );

            foreach ($upcomingTemporary as $tempChange) {
                if ($tempChange->status === ScheduleChange::STATUS_APPROVED && $tempChange->is_merge_request) {
                    $blocks = $this->applyMergeBlock($blocks, $tempChange, $timeSlotsByDay);
                } else {
                    $slotType = $tempChange->status === ScheduleChange::STATUS_PENDING ? 'pending' : 'temporary';
                    $blocks[] = $this->buildChangeBlock($tempChange, $slotType, $timeSlotsByDay);
                }
            }
        } else {
            $blocks = array_merge($blocks, $this->loadPenjadwalanBlocksForRoomAndDay($room, $dayOfWeek));
        }

        if ($includeOrganizationLoans) {
            foreach ($this->loadUpcomingHoldingRoomLoans($room->id, $refDateString, $ignoreRoomLoanId) as $roomLoan) {
                foreach ($roomLoan->bookingDateStrings() as $loanDate) {
                    if ($loanDate >= $refDateString && Carbon::parse($loanDate)->dayOfWeekIso === $dayOfWeek) {
                        $blocks[] = $this->buildOrganizationLoanBlock($roomLoan, $loanDate);
                    }
                }
            }
        }

        return $this->formatRoomAvailabilityResponse(
            room: $room,
            mode: 'day_of_week',
            date: null,
            dayOfWeek: $dayOfWeek,
            approvedRun: $approvedRun,
            daySlots: $daySlots,
            blocks: $this->sortBlocks($blocks),
        );
    }

    /**
     * Check whether a candidate time interval conflicts with any effective or pending block in a room.
     *
     * @return array{has_conflict: bool, conflicts: list<array<string, mixed>>}
     */
    public function checkConflicts(
        Room $room,
        string $changeType,
        ?CarbonInterface $targetDate,
        int $targetDayOfWeek,
        string $startTime,
        string $endTime,
        ?int $ignoreScheduleChangeId = null,
        ?CarbonInterface $referenceDate = null,
        ?int $ignoreScheduleEntryId = null,
        bool $includeOrganizationLoans = true,
    ): array {
        $schedule = $changeType === ScheduleChange::TYPE_TEMPORARY && $targetDate !== null
            ? $this->getRoomScheduleForDate($room, $targetDate, $ignoreScheduleChangeId, null, $ignoreScheduleEntryId, $includeOrganizationLoans)
            : $this->getRoomScheduleForDayOfWeek($room, $targetDayOfWeek, $referenceDate, $ignoreScheduleChangeId, null, $ignoreScheduleEntryId, $includeOrganizationLoans);

        $conflicts = [];
        foreach ($schedule['blocks'] as $block) {
            if ($this->timesOverlap($startTime, $endTime, $block['start_time_full'], $block['end_time_full'])) {
                $conflicts[] = $block;
            }
        }

        return [
            'has_conflict' => $conflicts !== [],
            'conflicts' => $conflicts,
        ];
    }

    /**
     * Resolve the current effective (room_id, day_of_week, start_time, end_time) for an entry.
     *
     * @return array{room_id: int, day_of_week: int, start_time: string, end_time: string}
     */
    public function resolveCurrentEffectiveSlot(ScheduleEntry $entry, ?CarbonInterface $referenceDate = null): array
    {
        $refDateString = ($referenceDate ?? now())->copy()->toDateString();

        $effectivePermanent = ScheduleChange::query()
            ->where('schedule_entry_id', $entry->id)
            ->where('change_type', ScheduleChange::TYPE_PERMANENT)
            ->where('status', ScheduleChange::STATUS_APPROVED)
            ->where(function ($q) use ($refDateString): void {
                $q->whereNull('effective_from')->orWhereDate('effective_from', '<=', $refDateString);
            })
            ->where(function ($q) use ($refDateString): void {
                $q->whereNull('effective_until')->orWhereDate('effective_until', '>=', $refDateString);
            })
            ->orderByDesc('effective_from')
            ->orderByDesc('id')
            ->first();

        if ($effectivePermanent !== null) {
            return [
                'room_id' => (int) $effectivePermanent->target_room_id,
                'day_of_week' => (int) $effectivePermanent->target_day_of_week,
                'start_time' => $this->normalizeTime((string) $effectivePermanent->target_start_time),
                'end_time' => $this->normalizeTime((string) $effectivePermanent->target_end_time),
            ];
        }

        $range = $this->resolveEntryTimeRange($entry);

        return [
            'room_id' => (int) $entry->room_id,
            'day_of_week' => (int) $entry->day_of_week,
            'start_time' => $range['start_time'],
            'end_time' => $range['end_time'],
        ];
    }

    /**
     * Detect lecturer or student-class schedule conflicts across all rooms at the target time.
     *
     * @return array{
     *     has_conflict: bool,
     *     class_conflict: array<string, mixed>|null,
     *     lecturer_conflict: array<string, mixed>|null
     * }
     */
    public function checkParticipantConflicts(
        ScheduleEntry $entry,
        string $changeType,
        ?CarbonInterface $targetDate,
        int $targetDayOfWeek,
        string $startTime,
        string $endTime,
        ?int $ignoreScheduleChangeId = null,
        ?int $mergeTargetEntryId = null,
        ?CarbonInterface $referenceDate = null,
    ): array {
        $req = $entry->requirement;
        if ($req === null) {
            return ['has_conflict' => false, 'class_conflict' => null, 'lecturer_conflict' => null];
        }

        $guestClassId = (int) $req->student_class_id;
        $guestLecturerId = (int) $req->lecturer_id;

        $approvedRun = $this->resolveApprovedRun($changeType === ScheduleChange::TYPE_TEMPORARY ? $targetDate : null, $req->academic_period_id);
        if ($approvedRun === null) {
            return ['has_conflict' => false, 'class_conflict' => null, 'lecturer_conflict' => null];
        }

        $entries = $this->loadApprovedRunEntries($approvedRun);
        $changes = $this->loadRunScheduleChanges($entries->pluck('id'), $ignoreScheduleChangeId);
        $timeSlotsByDay = $this->loadActiveTimeSlotsByDay();

        $refDateString = ($changeType === ScheduleChange::TYPE_TEMPORARY && $targetDate !== null
            ? $targetDate
            : ($referenceDate ?? now())
        )->copy()->toDateString();

        $effectivePermanentByEntry = $changes
            ->filter(fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_PERMANENT
                && $c->status === ScheduleChange::STATUS_APPROVED
                && ($c->effective_from === null || $c->effective_from->toDateString() <= $refDateString)
                && ($c->effective_until === null || $c->effective_until->toDateString() >= $refDateString))
            ->sortByDesc(fn (ScheduleChange $c): string => sprintf('%s-%010d', $c->effective_from?->toDateString() ?? '', $c->id))
            ->groupBy('schedule_entry_id')
            ->map(fn (Collection $group): ScheduleChange => $group->first());

        $classConflict = null;
        $lecturerConflict = null;

        $inspectCandidate = function (
            int $candidateEntryId,
            ?int $candidateClassId,
            ?int $candidateLecturerId,
            ?string $courseCode,
            ?string $courseName,
            ?string $className,
            ?Room $room,
            string $blockStart,
            string $blockEnd,
        ) use (
            $entry,
            $guestClassId,
            $guestLecturerId,
            $mergeTargetEntryId,
            $startTime,
            $endTime,
            &$classConflict,
            &$lecturerConflict,
        ): void {
            if ($candidateEntryId === $entry->id) {
                return;
            }
            if (! $this->timesOverlap($startTime, $endTime, $blockStart, $blockEnd)) {
                return;
            }

            $roomLabel = $room?->short_code ?? $room?->code ?? '-';
            $timeLabel = $this->formatShortTime($blockStart).'–'.$this->formatShortTime($blockEnd);

            if ($classConflict === null && $candidateClassId !== null && $candidateClassId === $guestClassId) {
                $classConflict = [
                    'schedule_entry_id' => $candidateEntryId,
                    'course_code' => $courseCode ?? '-',
                    'course_name' => $courseName ?? '-',
                    'class_name' => $className ?? '-',
                    'room_code' => $roomLabel,
                    'time_range' => $timeLabel,
                ];
            }

            $isMergeHost = $mergeTargetEntryId !== null && $candidateEntryId === $mergeTargetEntryId;
            if (! $isMergeHost && $lecturerConflict === null && $candidateLecturerId !== null && $candidateLecturerId === $guestLecturerId) {
                $lecturerConflict = [
                    'schedule_entry_id' => $candidateEntryId,
                    'course_code' => $courseCode ?? '-',
                    'course_name' => $courseName ?? '-',
                    'class_name' => $className ?? '-',
                    'room_code' => $roomLabel,
                    'time_range' => $timeLabel,
                ];
            }
        };

        // Track entries overridden by an approved temporary move on the specific target date
        $tempMovedEntryIdsOnDate = $changeType === ScheduleChange::TYPE_TEMPORARY && $targetDate !== null
            ? $changes
                ->filter(fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_TEMPORARY
                    && $c->status === ScheduleChange::STATUS_APPROVED
                    && $c->target_date?->toDateString() === $refDateString)
                ->pluck('schedule_entry_id')
                ->all()
            : [];

        foreach ($entries as $otherEntry) {
            if ($otherEntry->id === $entry->id) {
                continue;
            }

            // On a specific date, if an approved temporary move already relocated this entry, evaluate its temporary slot below
            if (in_array($otherEntry->id, $tempMovedEntryIdsOnDate, true)) {
                continue;
            }

            /** @var ScheduleChange|null $effectivePerm */
            $effectivePerm = $effectivePermanentByEntry->get($otherEntry->id);
            if ($effectivePerm !== null) {
                $candDay = (int) $effectivePerm->target_day_of_week;
                $candStart = $this->normalizeTime((string) $effectivePerm->target_start_time);
                $candEnd = $this->normalizeTime((string) $effectivePerm->target_end_time);
                $candRoom = $effectivePerm->targetRoom;
            } else {
                $range = $this->resolveEntryTimeRange($otherEntry, $timeSlotsByDay);
                $candDay = (int) $otherEntry->day_of_week;
                $candStart = $range['start_time'];
                $candEnd = $range['end_time'];
                $candRoom = $otherEntry->room;
            }

            if ($candDay !== $targetDayOfWeek) {
                continue;
            }

            $otherReq = $otherEntry->requirement;
            $inspectCandidate(
                candidateEntryId: $otherEntry->id,
                candidateClassId: $otherReq?->student_class_id,
                candidateLecturerId: $otherReq?->lecturer_id,
                courseCode: $otherReq?->course?->code,
                courseName: $otherReq?->course?->name,
                className: $otherReq?->studentClass?->name,
                room: $candRoom,
                blockStart: $candStart,
                blockEnd: $candEnd,
            );
        }

        // Also check pending permanent & matching temporary changes (approved or pending) across all rooms
        foreach ($changes as $otherChange) {
            if ($otherChange->schedule_entry_id === $entry->id) {
                continue;
            }

            if ($otherChange->change_type === ScheduleChange::TYPE_PERMANENT) {
                if ($otherChange->status !== ScheduleChange::STATUS_PENDING || (int) $otherChange->target_day_of_week !== $targetDayOfWeek) {
                    continue;
                }
            } else {
                if ($changeType === ScheduleChange::TYPE_TEMPORARY && $targetDate !== null) {
                    if ($otherChange->target_date?->toDateString() !== $refDateString) {
                        continue;
                    }
                } else {
                    if (
                        (int) $otherChange->target_day_of_week !== $targetDayOfWeek
                        || $otherChange->target_date === null
                        || $otherChange->target_date->toDateString() < $refDateString
                    ) {
                        continue;
                    }
                }
            }

            $otherReq = $otherChange->scheduleRequirement;
            $inspectCandidate(
                candidateEntryId: $otherChange->schedule_entry_id,
                candidateClassId: $otherReq?->student_class_id,
                candidateLecturerId: $otherReq?->lecturer_id,
                courseCode: $otherReq?->course?->code,
                courseName: $otherReq?->course?->name,
                className: $otherReq?->studentClass?->name,
                room: $otherChange->targetRoom,
                blockStart: $this->normalizeTime((string) $otherChange->target_start_time),
                blockEnd: $this->normalizeTime((string) $otherChange->target_end_time),
            );
        }

        return [
            'has_conflict' => $classConflict !== null || $lecturerConflict !== null,
            'class_conflict' => $classConflict,
            'lecturer_conflict' => $lecturerConflict,
        ];
    }

    /**
     * Check whether an organization room loan interval conflicts with academic schedules,
     * PJ schedule changes, or other holding organization room loans.
     *
     * @return array{has_conflict: bool, conflicts: list<array<string, mixed>>}
     */
    public function checkRoomLoanConflicts(
        Room $room,
        CarbonInterface $bookingDate,
        string $startTime,
        string $endTime,
        ?int $ignoreRoomLoanId = null,
    ): array {
        $schedule = $this->getRoomScheduleForDate(
            room: $room,
            date: $bookingDate,
            ignoreScheduleChangeId: null,
            ignoreRoomLoanId: $ignoreRoomLoanId,
        );

        $conflicts = [];
        foreach ($schedule['blocks'] as $block) {
            if ($this->timesOverlap($startTime, $endTime, $block['start_time_full'], $block['end_time_full'])) {
                $conflicts[] = $block;
            }
        }

        return [
            'has_conflict' => $conflicts !== [],
            'conflicts' => $conflicts,
        ];
    }

    /**
     * Return the approved PJ's assigned class schedules (original and current effective slot).
     *
     * @return array<int, array<string, mixed>>
     */
    public function getMyEffectiveSchedules(User $user, ?CarbonInterface $referenceDate = null): array
    {
        $assignments = $user->approvedPjAssignments()
            ->with([
                'mataKuliah.segments',
                'scheduleRequirement.academicPeriod',
                'scheduleRequirement.course.studyProgram',
                'scheduleRequirement.lecturer',
                'scheduleRequirement.studentClass',
            ])
            ->get();

        if ($assignments->isEmpty()) {
            throw new ScheduleChangeDomainException(
                'Akun Anda belum memiliki penugasan PJ aktif.',
                'pj_assignment_not_approved',
                403,
            );
        }

        $refDateString = ($referenceDate ?? now())->copy()->toDateString();
        $timeSlotsByDay = $this->loadActiveTimeSlotsByDay();
        $results = [];
        $seenEntryIds = [];

        foreach ($assignments as $assignment) {
            $requirement = $assignment->scheduleRequirement;
            if ($requirement === null) {
                if ($assignment->mataKuliah !== null) {
                    foreach ($this->buildEffectiveSchedulesFromMataKuliah($assignment->mataKuliah) as $item) {
                        $results[] = $item;
                    }
                }

                continue;
            }

            $approvedRun = $this->resolveApprovedRun(null, $requirement->academic_period_id);
            if ($approvedRun === null) {
                if ($assignment->mataKuliah !== null) {
                    foreach ($this->buildEffectiveSchedulesFromMataKuliah($assignment->mataKuliah) as $item) {
                        $results[] = $item;
                    }
                }

                continue;
            }

            $entries = ScheduleEntry::query()
                ->with(['room.building', 'timeSlot'])
                ->where('schedule_run_id', $approvedRun->id)
                ->where('schedule_requirement_id', $requirement->id)
                ->orderBy('day_of_week')
                ->orderBy('time_slot_id')
                ->get();

            if ($entries->isEmpty()) {
                if ($assignment->mataKuliah !== null) {
                    foreach ($this->buildEffectiveSchedulesFromMataKuliah($assignment->mataKuliah) as $item) {
                        $results[] = $item;
                    }
                }

                continue;
            }

            $changesByEntry = ScheduleChange::query()
                ->with(['targetRoom.building'])
                ->whereIn('schedule_entry_id', $entries->pluck('id'))
                ->whereIn('status', [ScheduleChange::STATUS_PENDING, ScheduleChange::STATUS_APPROVED])
                ->orderByDesc('id')
                ->get()
                ->groupBy('schedule_entry_id');

            $course = $requirement->course;
            $studyProgram = $course?->studyProgram;
            $lecturer = $requirement->lecturer;
            $studentClass = $requirement->studentClass;
            $period = $requirement->academicPeriod;

            foreach ($entries as $entry) {
                if (isset($seenEntryIds[$entry->id])) {
                    continue;
                }
                $seenEntryIds[$entry->id] = true;

                $origRange = $this->resolveEntryTimeRange($entry, $timeSlotsByDay);
                $entryChanges = $changesByEntry->get($entry->id, collect());

                /** @var ScheduleChange|null $effectivePermanent */
                $effectivePermanent = $entryChanges
                    ->filter(fn (ScheduleChange $c): bool => $c->change_type === ScheduleChange::TYPE_PERMANENT
                        && $c->status === ScheduleChange::STATUS_APPROVED
                        && ($c->effective_from === null || $c->effective_from->toDateString() <= $refDateString)
                        && ($c->effective_until === null || $c->effective_until->toDateString() >= $refDateString))
                    ->sortByDesc(fn (ScheduleChange $c): string => sprintf('%s-%010d', $c->effective_from?->toDateString() ?? '', $c->id))
                    ->first();

                $originalSlot = [
                    'room' => $this->formatRoomSummary($entry->room),
                    'day_of_week' => $entry->day_of_week,
                    'day_name' => self::DAY_NAMES[$entry->day_of_week] ?? (string) $entry->day_of_week,
                    'start_time' => $this->formatShortTime($origRange['start_time']),
                    'end_time' => $this->formatShortTime($origRange['end_time']),
                    'duration_slots' => $entry->duration_slots,
                ];

                $effectiveSlot = $effectivePermanent !== null ? [
                    'room' => $this->formatRoomSummary($effectivePermanent->targetRoom),
                    'day_of_week' => $effectivePermanent->target_day_of_week,
                    'day_name' => self::DAY_NAMES[$effectivePermanent->target_day_of_week] ?? (string) $effectivePermanent->target_day_of_week,
                    'start_time' => $this->formatShortTime($effectivePermanent->target_start_time),
                    'end_time' => $this->formatShortTime($effectivePermanent->target_end_time),
                    'duration_slots' => $entry->duration_slots,
                ] : $originalSlot;

                $activeChanges = $entryChanges
                    ->filter(function (ScheduleChange $c) use ($refDateString): bool {
                        if ($c->status === ScheduleChange::STATUS_PENDING) {
                            return true;
                        }
                        if ($c->change_type === ScheduleChange::TYPE_TEMPORARY) {
                            return $c->target_date !== null && $c->target_date->toDateString() >= $refDateString;
                        }

                        return $c->effective_until === null || $c->effective_until->toDateString() >= $refDateString;
                    })
                    ->map(fn (ScheduleChange $c): array => [
                        'id' => $c->id,
                        'change_type' => $c->change_type,
                        'status' => $c->status,
                        'target_date' => $c->target_date?->toDateString(),
                        'target_day_of_week' => $c->target_day_of_week,
                        'target_day_name' => self::DAY_NAMES[$c->target_day_of_week] ?? (string) $c->target_day_of_week,
                        'target_start_time' => $this->formatShortTime($c->target_start_time),
                        'target_end_time' => $this->formatShortTime($c->target_end_time),
                        'target_room' => $this->formatRoomSummary($c->targetRoom),
                        'is_merge_request' => $c->is_merge_request,
                        'host_pj_status' => $c->host_pj_status,
                    ])
                    ->values()
                    ->all();

                $results[] = [
                    'schedule_entry_id' => $entry->id,
                    'schedule_requirement_id' => $requirement->id,
                    'mata_kuliah_id' => $assignment->mata_kuliah_id,
                    'academic_period' => $period ? [
                        'id' => $period->id,
                        'code' => $period->code,
                        'name' => $period->name,
                        'start_date' => $period->start_date?->toDateString(),
                        'end_date' => $period->end_date?->toDateString(),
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
                    'original_slot' => $originalSlot,
                    'effective_slot' => $effectiveSlot,
                    'has_active_permanent_move' => $effectivePermanent !== null,
                    'active_changes' => $activeChanges,
                ];
            }
        }

        return $results;
    }

    /**
     * @return Collection<int, Collection<int, TimeSlot>>
     */
    private function loadActiveTimeSlotsByDay(): Collection
    {
        return TimeSlot::query()
            ->where('is_active', true)
            ->orderBy('day_of_week')
            ->orderBy('slot_order')
            ->get()
            ->groupBy('day_of_week')
            ->map(fn (Collection $group): Collection => $group->keyBy('slot_order'));
    }

    /**
     * @return Collection<int, ScheduleEntry>
     */
    private function loadApprovedRunEntries(ScheduleRun $approvedRun): Collection
    {
        return ScheduleEntry::query()
            ->with([
                'requirement.course.studyProgram',
                'requirement.lecturer',
                'requirement.studentClass',
                'room.building',
                'timeSlot',
            ])
            ->where('schedule_run_id', $approvedRun->id)
            ->get();
    }

    /**
     * @param  Collection<int, int>  $entryIds
     * @return Collection<int, ScheduleChange>
     */
    private function loadRunScheduleChanges(Collection $entryIds, ?int $ignoreScheduleChangeId): Collection
    {
        if ($entryIds->isEmpty()) {
            return collect();
        }

        return ScheduleChange::query()
            ->with([
                'scheduleEntry.room',
                'scheduleEntry.timeSlot',
                'scheduleRequirement.course.studyProgram',
                'scheduleRequirement.lecturer',
                'scheduleRequirement.studentClass',
                'targetRoom.building',
                'requester:id,name',
            ])
            ->whereIn('schedule_entry_id', $entryIds)
            ->where(function ($query): void {
                $query->where('status', ScheduleChange::STATUS_APPROVED)
                    ->orWhere(function ($pendingQuery): void {
                        $pendingQuery->where('status', ScheduleChange::STATUS_PENDING)
                            ->where(function ($expQuery): void {
                                $expQuery->whereNull('expires_at')
                                    ->orWhere('expires_at', '>', now());
                            });
                    });
            })
            ->when(
                $ignoreScheduleChangeId !== null,
                fn ($query) => $query->whereKeyNot($ignoreScheduleChangeId),
            )
            ->get();
    }

    /**
     * @return array<string, mixed>
     */
    private function buildPermanentEntryBlock(
        ScheduleEntry $entry,
        string $startFull,
        string $endFull,
        ?int $scheduleChangeId,
    ): array {
        $req = $entry->requirement;
        $course = $req?->course;
        $prodi = $course?->studyProgram;
        $lecturer = $req?->lecturer;
        $studentClass = $req?->studentClass;
        $classSummary = $this->formatMergedClassSummary(
            course: $course,
            prodi: $prodi,
            lecturer: $lecturer,
            studentClass: $studentClass,
            scheduleEntryId: $entry->id,
            scheduleChangeId: $scheduleChangeId,
        );

        return [
            'slot_type' => 'permanent',
            'status' => ScheduleChange::STATUS_APPROVED,
            'change_type' => $scheduleChangeId !== null ? ScheduleChange::TYPE_PERMANENT : null,
            'schedule_entry_id' => $entry->id,
            'schedule_change_id' => $scheduleChangeId,
            'schedule_requirement_id' => $entry->schedule_requirement_id,
            'start_time' => $this->formatShortTime($startFull),
            'end_time' => $this->formatShortTime($endFull),
            'start_time_full' => $startFull,
            'end_time_full' => $endFull,
            'target_date' => null,
            'origin_label' => null,
            'is_merge' => false,
            'course' => $classSummary['course'],
            'lecturer' => $classSummary['lecturer'],
            'student_class' => $classSummary['student_class'],
            'merged_classes' => [$classSummary],
            'total_student_count' => (int) ($studentClass?->student_count ?? 0),
        ];
    }

    /**
     * @param  Collection<int, Collection<int, TimeSlot>>  $timeSlotsByDay
     * @return array<string, mixed>
     */
    private function buildChangeBlock(
        ScheduleChange $change,
        string $slotType,
        Collection $timeSlotsByDay,
    ): array {
        $req = $change->scheduleRequirement;
        $course = $req?->course;
        $prodi = $course?->studyProgram;
        $lecturer = $req?->lecturer;
        $studentClass = $req?->studentClass;
        $startFull = $this->normalizeTime($change->target_start_time);
        $endFull = $this->normalizeTime($change->target_end_time);

        $classSummary = $this->formatMergedClassSummary(
            course: $course,
            prodi: $prodi,
            lecturer: $lecturer,
            studentClass: $studentClass,
            scheduleEntryId: $change->schedule_entry_id,
            scheduleChangeId: $change->id,
        );

        return [
            'slot_type' => $slotType,
            'status' => $change->status,
            'change_type' => $change->change_type,
            'schedule_entry_id' => $change->schedule_entry_id,
            'schedule_change_id' => $change->id,
            'schedule_requirement_id' => $change->schedule_requirement_id,
            'start_time' => $this->formatShortTime($startFull),
            'end_time' => $this->formatShortTime($endFull),
            'start_time_full' => $startFull,
            'end_time_full' => $endFull,
            'skip_break' => (bool) $change->skip_break,
            'target_date' => $change->target_date?->toDateString(),
            'origin_label' => $this->buildOriginLabel($change, $timeSlotsByDay),
            'requester_name' => $change->requester?->name,
            'is_merge' => $change->is_merge_request,
            'course' => $classSummary['course'],
            'lecturer' => $classSummary['lecturer'],
            'student_class' => $classSummary['student_class'],
            'merged_classes' => [$classSummary],
            'total_student_count' => (int) ($studentClass?->student_count ?? 0),
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $blocks
     * @param  Collection<int, Collection<int, TimeSlot>>  $timeSlotsByDay
     * @return array<int, array<string, mixed>>
     */
    private function applyMergeBlock(
        array $blocks,
        ScheduleChange $mergeChange,
        Collection $timeSlotsByDay,
    ): array {
        $req = $mergeChange->scheduleRequirement;
        $guestSummary = $this->formatMergedClassSummary(
            course: $req?->course,
            prodi: $req?->course?->studyProgram,
            lecturer: $req?->lecturer,
            studentClass: $req?->studentClass,
            scheduleEntryId: $mergeChange->schedule_entry_id,
            scheduleChangeId: $mergeChange->id,
        );
        $guestCount = (int) ($req?->studentClass?->student_count ?? 0);
        $mergeStart = $this->normalizeTime($mergeChange->target_start_time);
        $mergeEnd = $this->normalizeTime($mergeChange->target_end_time);

        foreach ($blocks as $index => $block) {
            $matchesEntry = $mergeChange->merge_target_entry_id !== null
                && ($block['schedule_entry_id'] ?? null) === $mergeChange->merge_target_entry_id
                && $block['start_time_full'] === $mergeStart
                && $block['end_time_full'] === $mergeEnd;

            $matchesChange = $mergeChange->merge_target_change_id !== null
                && ($block['schedule_change_id'] ?? null) === $mergeChange->merge_target_change_id;

            $matchesExactTime = $block['slot_type'] !== 'pending'
                && $block['start_time_full'] === $mergeStart
                && $block['end_time_full'] === $mergeEnd;

            if ($matchesEntry || $matchesChange || $matchesExactTime) {
                $blocks[$index]['slot_type'] = 'merged';
                $blocks[$index]['is_merge'] = true;
                $blocks[$index]['merged_classes'][] = $guestSummary;
                $blocks[$index]['total_student_count'] += $guestCount;

                return $blocks;
            }
        }

        $fallback = $this->buildChangeBlock($mergeChange, 'merged', $timeSlotsByDay);
        $fallback['is_merge'] = true;
        $blocks[] = $fallback;

        return $blocks;
    }

    /**
     * Resolve the effective origin slot for a `ScheduleChange`, preferring any prior approved permanent move.
     *
     * @param  Collection<int, Collection<int, TimeSlot>>|null  $timeSlotsByDay
     * @return array<string, mixed>|null
     */
    public function resolveOriginSlotForChange(ScheduleChange $change, ?Collection $timeSlotsByDay = null): ?array
    {
        $entry = $change->relationLoaded('scheduleEntry')
            ? $change->scheduleEntry
            : $change->scheduleEntry()->with(['room.building', 'timeSlot'])->first();

        $priorPermanent = ScheduleChange::query()
            ->with('targetRoom.building')
            ->where('schedule_entry_id', $change->schedule_entry_id)
            ->where('id', '<', $change->id)
            ->where('change_type', ScheduleChange::TYPE_PERMANENT)
            ->where('status', ScheduleChange::STATUS_APPROVED)
            ->when(
                $change->target_date !== null,
                function ($query) use ($change): void {
                    $dateStr = $change->target_date->toDateString();
                    $query->where(function ($q) use ($dateStr): void {
                        $q->whereNull('effective_from')->orWhereDate('effective_from', '<=', $dateStr);
                    })->where(function ($q) use ($dateStr): void {
                        $q->whereNull('effective_until')->orWhereDate('effective_until', '>=', $dateStr);
                    });
                },
            )
            ->orderByDesc('effective_from')
            ->orderByDesc('id')
            ->first();

        if ($priorPermanent !== null) {
            $room = $priorPermanent->targetRoom;
            $building = $room?->building;

            return [
                'room' => $room ? [
                    'id' => $room->id,
                    'code' => $room->code,
                    'short_code' => $room->short_code,
                    'name' => $room->name,
                    'floor' => $room->floor,
                    'building_code' => $building?->code,
                    'building_name' => $building?->name,
                ] : null,
                'day_of_week' => $priorPermanent->target_day_of_week,
                'day_name' => self::DAY_NAMES[$priorPermanent->target_day_of_week] ?? (string) $priorPermanent->target_day_of_week,
                'start_time' => $this->formatShortTime((string) $priorPermanent->target_start_time),
                'end_time' => $this->formatShortTime((string) $priorPermanent->target_end_time),
                'duration_slots' => $entry?->duration_slots ?? 1,
            ];
        }

        if ($entry === null) {
            return null;
        }

        $entry->loadMissing(['room.building', 'timeSlot']);
        if ($entry->timeSlot === null) {
            return null;
        }

        $origRoom = $entry->room;
        $origBuilding = $origRoom?->building;
        $origRange = $this->resolveEntryTimeRange($entry, $timeSlotsByDay);

        return [
            'room' => $origRoom ? [
                'id' => $origRoom->id,
                'code' => $origRoom->code,
                'short_code' => $origRoom->short_code,
                'name' => $origRoom->name,
                'floor' => $origRoom->floor,
                'building_code' => $origBuilding?->code,
                'building_name' => $origBuilding?->name,
            ] : null,
            'day_of_week' => $entry->day_of_week,
            'day_name' => self::DAY_NAMES[$entry->day_of_week] ?? (string) $entry->day_of_week,
            'start_time' => $this->formatShortTime($origRange['start_time']),
            'end_time' => $this->formatShortTime($origRange['end_time']),
            'duration_slots' => $entry->duration_slots,
        ];
    }

    /**
     * @param  Collection<int, Collection<int, TimeSlot>>  $timeSlotsByDay
     */
    private function buildOriginLabel(ScheduleChange $change, Collection $timeSlotsByDay): ?string
    {
        $origin = $this->resolveOriginSlotForChange($change, $timeSlotsByDay);
        if ($origin === null) {
            return null;
        }

        $origRoomCode = $origin['room']['short_code'] ?? $origin['room']['code'] ?? '-';

        return "Pindahan dari {$origin['day_name']} {$origin['start_time']}–{$origin['end_time']} ({$origRoomCode})";
    }

    /**
     * @return array<string, mixed>
     */
    private function formatMergedClassSummary(
        mixed $course,
        mixed $prodi,
        mixed $lecturer,
        mixed $studentClass,
        ?int $scheduleEntryId,
        ?int $scheduleChangeId,
    ): array {
        return [
            'schedule_entry_id' => $scheduleEntryId,
            'schedule_change_id' => $scheduleChangeId,
            'course' => $course ? [
                'id' => $course->id,
                'code' => $course->code,
                'name' => $course->name,
                'sks' => $course->sks,
                'study_program' => $prodi ? [
                    'id' => $prodi->id,
                    'code' => $prodi->code,
                    'name' => $prodi->name,
                    'color_hex' => $prodi->color_hex,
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
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function formatRoomSummary(?Room $room): ?array
    {
        if ($room === null) {
            return null;
        }

        $room->loadMissing('building');

        return [
            'id' => $room->id,
            'building_id' => $room->building_id,
            'building_code' => $room->building?->code,
            'building_name' => $room->building?->name,
            'code' => $room->code,
            'short_code' => $room->short_code,
            'name' => $room->name,
            'floor' => $room->floor,
            'capacity' => $room->capacity,
            'room_type' => $room->room_type,
        ];
    }

    /**
     * @return Collection<int, RoomLoan>
     */
    private function loadHoldingRoomLoansForDate(int $roomId, string $dateString, ?int $ignoreRoomLoanId): Collection
    {
        return RoomLoan::query()
            ->with(['user:id,name,nim_nip'])
            ->whereNotNull('room_id')
            ->where('room_id', $roomId)
            ->whereIn('status', RoomLoanStatus::blockingValues())
            ->when(
                $ignoreRoomLoanId !== null,
                fn ($query) => $query->whereKeyNot($ignoreRoomLoanId),
            )
            ->where(function ($query) use ($dateString): void {
                $query->whereDate('booking_date', $dateString)
                    ->orWhereHas('extraDates', fn ($dates) => $dates->where('booking_date', $dateString))
                    ->orWhere(function ($legacyQuery) use ($dateString): void {
                        $legacyQuery->whereNull('booking_date')
                            ->whereDate('start_at', '<=', $dateString)
                            ->whereDate('end_at', '>=', $dateString);
                    });
            })
            ->get();
    }

    /**
     * @return Collection<int, RoomLoan>
     */
    private function loadUpcomingHoldingRoomLoans(
        int $roomId,
        string $refDateString,
        ?int $ignoreRoomLoanId,
    ): Collection {
        return RoomLoan::query()
            ->with(['user:id,name,nim_nip', 'extraDates'])
            ->whereNotNull('room_id')
            ->where('room_id', $roomId)
            ->whereIn('status', RoomLoanStatus::blockingValues())
            ->when(
                $ignoreRoomLoanId !== null,
                fn ($query) => $query->whereKeyNot($ignoreRoomLoanId),
            )
            ->where(function ($query) use ($refDateString): void {
                $query->whereDate('booking_date', '>=', $refDateString)
                    ->orWhereHas('extraDates', fn ($dates) => $dates->where('booking_date', '>=', $refDateString))
                    ->orWhere(function ($legacyQuery) use ($refDateString): void {
                        $legacyQuery->whereNull('booking_date')
                            ->whereDate('end_at', '>=', $refDateString);
                    });
            })
            ->get();
    }

    /**
     * @return array<string, mixed>
     */
    private function buildOrganizationLoanBlock(RoomLoan $loan, string $dateString): array
    {
        $rawStart = $loan->start_time ?? $loan->start_at?->format('H:i:s') ?? '00:00:00';
        $rawEnd = $loan->end_time ?? $loan->end_at?->format('H:i:s') ?? '23:59:59';
        $startFull = $this->normalizeTime((string) $rawStart);
        $endFull = $this->normalizeTime((string) $rawEnd);

        $statusEnum = $loan->statusEnum();
        $slotType = in_array($loan->status, [
            RoomLoanStatus::Completed->value,
            RoomLoanStatus::AwaitingItemReturn->value,
        ], true)
            ? 'organization'
            : 'organization_pending';
        $organizationName = $loan->organization_name ?? $loan->user?->name ?? 'Organisasi';
        $eventName = $loan->event_name ?? $loan->purpose;

        return [
            'slot_type' => $slotType,
            'status' => $loan->status,
            'change_type' => null,
            'schedule_entry_id' => null,
            'schedule_change_id' => null,
            'schedule_requirement_id' => null,
            'room_loan_id' => $loan->id,
            'start_time' => $this->formatShortTime($startFull),
            'end_time' => $this->formatShortTime($endFull),
            'start_time_full' => $startFull,
            'end_time_full' => $endFull,
            'target_date' => $dateString,
            'origin_label' => null,
            'is_merge' => false,
            'course' => null,
            'lecturer' => null,
            'student_class' => null,
            'merged_classes' => [],
            'total_student_count' => (int) $loan->attendee_count,
            'organization_booking' => [
                'room_loan_id' => $loan->id,
                'event_name' => $eventName,
                'organization_name' => $organizationName,
                'pic_name' => $loan->pic_name,
                'attendee_count' => (int) $loan->attendee_count,
                'status' => $loan->status,
                'status_label' => $statusEnum?->label() ?? (string) $loan->status,
            ],
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $blocks
     * @return list<array<string, mixed>>
     */
    private function sortBlocks(array $blocks): array
    {
        usort($blocks, function (array $a, array $b): int {
            $startCompare = strcmp((string) $a['start_time_full'], (string) $b['start_time_full']);
            if ($startCompare !== 0) {
                return $startCompare;
            }

            return strcmp((string) $a['end_time_full'], (string) $b['end_time_full']);
        });

        return array_values($blocks);
    }

    /**
     * @param  Collection<int, TimeSlot>  $daySlots
     * @param  list<array<string, mixed>>  $blocks
     * @return array<string, mixed>
     */
    private function formatRoomAvailabilityResponse(
        Room $room,
        string $mode,
        ?string $date,
        int $dayOfWeek,
        ?ScheduleRun $approvedRun,
        Collection $daySlots,
        array $blocks,
    ): array {
        $period = $approvedRun?->academicPeriod;

        return [
            'room' => $this->formatRoomSummary($room),
            'mode' => $mode,
            'date' => $date,
            'day_of_week' => $dayOfWeek,
            'day_name' => self::DAY_NAMES[$dayOfWeek] ?? (string) $dayOfWeek,
            'academic_period' => $period ? [
                'id' => $period->id,
                'code' => $period->code,
                'name' => $period->name,
                'start_date' => $period->start_date?->toDateString(),
                'end_date' => $period->end_date?->toDateString(),
            ] : null,
            'schedule_run_id' => $approvedRun?->id,
            'time_slots' => $daySlots->map(fn (TimeSlot $slot): array => [
                'id' => $slot->id,
                'day_of_week' => $slot->day_of_week,
                'slot_order' => $slot->slot_order,
                'start_time' => $this->formatShortTime((string) $slot->start_time),
                'end_time' => $this->formatShortTime((string) $slot->end_time),
                'label' => $slot->label,
                'is_break' => $slot->is_break,
            ])->values()->all(),
            'blocks' => $blocks,
        ];
    }

    private function resolveReadOnlyPengaturanWaktu(): PengaturanWaktu
    {
        $row = PengaturanWaktu::query()->first();
        if ($row !== null) {
            return $row;
        }

        return new PengaturanWaktu([
            'durasi_sks' => 50,
            'mulai_pagi' => '07:00',
            'istirahat' => 60,
            'istirahat_mulai' => '12:00',
            'istirahat_selesai' => '13:00',
            'mulai_pagi_jumat' => '07:00',
            'istirahat_mulai_jumat' => '12:00',
            'mulai_siang_jumat' => '13:00',
        ]);
    }

    /**
     * Build read-only fallback TimeSlot models from PengaturanWaktu when `time_slots` table is empty.
     *
     * @return Collection<int, TimeSlot>
     */
    private function buildFallbackTimeSlotsForDay(int $dayOfWeek): Collection
    {
        $dayName = self::DAY_NAMES[$dayOfWeek] ?? null;
        if ($dayName === null) {
            return collect();
        }

        $settings = $this->resolveReadOnlyPengaturanWaktu();
        $slots = TimeSlotCalculator::buildDaySlots(mb_strtoupper($dayName), $settings);

        return collect($slots)->values()->map(function (array $slot, int $index) use ($dayOfWeek): TimeSlot {
            $slotOrder = $index + 1;
            $isBreak = (bool) $slot['isBreak'];
            $label = $isBreak
                ? "Istirahat {$slot['startTime']} - {$slot['endTime']}"
                : "{$slot['startTime']} - {$slot['endTime']}";

            $model = new TimeSlot([
                'day_of_week' => $dayOfWeek,
                'slot_order' => $slotOrder,
                'start_time' => $slot['startTime'].':00',
                'end_time' => $slot['endTime'].':00',
                'label' => $label,
                'is_break' => $isBreak,
                'is_active' => true,
            ]);
            $model->id = ($dayOfWeek * 100) + $slotOrder;

            return $model;
        });
    }

    /**
     * Build effective schedule items for a PJ assigned to a Penjadwalan `MataKuliah`.
     *
     * @return list<array<string, mixed>>
     */
    private function buildEffectiveSchedulesFromMataKuliah(MataKuliah $mk): array
    {
        $segments = $mk->segments
            ->sortBy(fn (JadwalSegmen $seg): array => [$seg->segmen_ke, $seg->id])
            ->values();

        if ($segments->isEmpty()) {
            return [];
        }

        $settings = $this->resolveReadOnlyPengaturanWaktu();

        $dosenCodes = array_values(array_filter(
            [$mk->kode_dosen_1, $mk->kode_dosen_2],
            fn (?string $c): bool => $c !== null && $c !== '',
        ));
        $lecturersByCode = $dosenCodes !== []
            ? Dosen::query()->whereIn('kode', $dosenCodes)->get()->keyBy('kode')
            : collect();

        $studyProgramsByCode = StudyProgram::query()
            ->get()
            ->keyBy(fn (StudyProgram $p): string => mb_strtoupper(trim((string) $p->code)));

        $meta = $this->resolvePenjadwalanCourseMeta($mk, $lecturersByCode, $studyProgramsByCode);

        $ruanganIds = $segments->pluck('ruangan_id')->unique()->values()->all();
        $ruangansById = $ruanganIds !== []
            ? Ruangan::query()->whereKey($ruanganIds)->get()->keyBy('id')
            : collect();

        $rooms = Room::query()->with('building')->get();
        $dayNumbers = array_flip(array_map('mb_strtoupper', self::DAY_NAMES));

        return $segments->map(function (JadwalSegmen $seg) use ($mk, $meta, $settings, $ruangansById, $rooms, $dayNumbers): array {
            $dayUpper = mb_strtoupper(trim((string) $seg->hari));
            $dayOfWeek = $dayNumbers[$dayUpper] ?? 1;
            $range = TimeSlotCalculator::getSegmentTimeRange(
                $seg->hari,
                $seg->pos_awal,
                $seg->panjang,
                $settings,
                (bool) $seg->include_break,
            );

            /** @var Ruangan|null $ruangan */
            $ruangan = $ruangansById->get($seg->ruangan_id);
            $matchedRoom = $ruangan ? $this->resolveRoomForRuangan($ruangan, $rooms) : null;

            $roomSummary = $matchedRoom
                ? $this->formatRoomSummary($matchedRoom)
                : [
                    'id' => $ruangan?->id ?? $seg->ruangan_id,
                    'code' => $ruangan?->kode ?? "R-{$seg->ruangan_id}",
                    'short_code' => $ruangan?->kode ?? "R-{$seg->ruangan_id}",
                    'name' => $ruangan?->label ?? "Ruangan {$seg->ruangan_id}",
                    'floor' => 1,
                    'capacity' => 0,
                    'building' => $ruangan ? [
                        'id' => 0,
                        'code' => $ruangan->gedung,
                        'name' => $ruangan->gedung,
                    ] : null,
                ];

            $slot = [
                'room' => $roomSummary,
                'day_of_week' => $dayOfWeek,
                'day_name' => self::DAY_NAMES[$dayOfWeek] ?? $seg->hari,
                'start_time' => $this->formatShortTime($this->normalizeTime($range['startTime'])),
                'end_time' => $this->formatShortTime($this->normalizeTime($range['endTime'])),
                'duration_slots' => $seg->panjang,
            ];

            return [
                'schedule_entry_id' => $seg->id,
                'schedule_requirement_id' => $mk->id,
                'jadwal_segmen_id' => $seg->id,
                'mata_kuliah_id' => $mk->id,
                'academic_period' => null,
                'course' => $meta['course'],
                'lecturer' => $meta['lecturer'],
                'student_class' => $meta['student_class'],
                'original_slot' => $slot,
                'effective_slot' => $slot,
                'has_active_permanent_move' => false,
                'active_changes' => [],
            ];
        })->values()->all();
    }

    /**
     * Expand room code variants (e.g. `B.02.002` / `20.4E.02.005` <-> `B2.002` / `E2.005`).
     *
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

    /**
     * Match a facilities `Room` to one or more `ruangan` IDs from the Penjadwalan module.
     *
     * @return list<int>
     */
    private function resolveMatchingRuanganIds(Room $room): array
    {
        $candidates = $this->normalizeRoomCodeCandidates($room->short_code, $room->code);
        if ($candidates === []) {
            return [];
        }

        return Ruangan::query()
            ->get(['id', 'kode'])
            ->filter(fn (Ruangan $r): bool => in_array(mb_strtoupper(trim((string) $r->kode)), $candidates, true))
            ->pluck('id')
            ->map(fn (mixed $id): int => (int) $id)
            ->values()
            ->all();
    }

    /**
     * Find the facilities `Room` corresponding to a Penjadwalan `Ruangan` record.
     *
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
     * Load Admin-generated `jadwal_segmen` blocks for a room & day when no approved `ScheduleRun` exists.
     *
     * @return list<array<string, mixed>>
     */
    private function loadPenjadwalanBlocksForRoomAndDay(Room $room, int $dayOfWeek): array
    {
        if ($dayOfWeek < 1 || $dayOfWeek > 6) {
            return [];
        }

        $dayUpper = mb_strtoupper(self::DAY_NAMES[$dayOfWeek] ?? '');
        if ($dayUpper === '') {
            return [];
        }

        $ruanganIds = $this->resolveMatchingRuanganIds($room);
        if ($ruanganIds === []) {
            return [];
        }

        $segments = JadwalSegmen::query()
            ->with('mataKuliah')
            ->whereIn('ruangan_id', $ruanganIds)
            ->where('hari', $dayUpper)
            ->orderBy('pos_awal')
            ->orderBy('id')
            ->get();

        if ($segments->isEmpty()) {
            return [];
        }

        $settings = $this->resolveReadOnlyPengaturanWaktu();

        $dosenCodes = $segments
            ->flatMap(function (JadwalSegmen $seg): array {
                $mk = $seg->mataKuliah;
                if ($mk === null) {
                    return [];
                }

                return array_filter([$mk->kode_dosen_1, $mk->kode_dosen_2], fn (?string $c): bool => $c !== null && $c !== '');
            })
            ->unique()
            ->values()
            ->all();

        $lecturersByCode = $dosenCodes !== []
            ? Dosen::query()->whereIn('kode', $dosenCodes)->get()->keyBy('kode')
            : collect();

        $studyProgramsByCode = StudyProgram::query()
            ->get()
            ->keyBy(fn (StudyProgram $p): string => mb_strtoupper(trim((string) $p->code)));

        $blocks = [];

        foreach ($segments as $seg) {
            /** @var MataKuliah|null $mk */
            $mk = $seg->mataKuliah;
            if ($mk === null) {
                continue;
            }

            $range = TimeSlotCalculator::getSegmentTimeRange(
                $seg->hari,
                $seg->pos_awal,
                $seg->panjang,
                $settings,
                (bool) $seg->include_break,
            );
            $startFull = $this->normalizeTime($range['startTime']);
            $endFull = $this->normalizeTime($range['endTime']);

            $meta = $this->resolvePenjadwalanCourseMeta($mk, $lecturersByCode, $studyProgramsByCode);

            $classSummary = [
                'schedule_entry_id' => null,
                'schedule_change_id' => null,
                'course' => $meta['course'],
                'lecturer' => $meta['lecturer'],
                'student_class' => $meta['student_class'],
            ];

            $blocks[] = [
                'slot_type' => 'permanent',
                'status' => ScheduleChange::STATUS_APPROVED,
                'change_type' => null,
                'schedule_entry_id' => null,
                'schedule_change_id' => null,
                'schedule_requirement_id' => null,
                'jadwal_segmen_id' => $seg->id,
                'start_time' => $this->formatShortTime($startFull),
                'end_time' => $this->formatShortTime($endFull),
                'start_time_full' => $startFull,
                'end_time_full' => $endFull,
                'target_date' => null,
                'origin_label' => null,
                'is_merge' => false,
                'course' => $meta['course'],
                'lecturer' => $meta['lecturer'],
                'student_class' => $meta['student_class'],
                'merged_classes' => [$classSummary],
                'total_student_count' => 0,
            ];
        }

        return $blocks;
    }

    /**
     * Build normalized course, lecturer, and student-class summaries for a Penjadwalan `MataKuliah`.
     *
     * @param  Collection<string, Dosen>  $lecturersByCode
     * @param  Collection<string, StudyProgram>  $studyProgramsByCode
     * @return array{course: array<string, mixed>, lecturer: array<string, mixed>, student_class: array<string, mixed>}
     */
    private function resolvePenjadwalanCourseMeta(
        MataKuliah $mk,
        Collection $lecturersByCode,
        Collection $studyProgramsByCode,
    ): array {
        $effectiveCodes = $mk->getEffectiveDosenCodes();
        $primaryCode = $effectiveCodes[0] ?? null;
        /** @var Dosen|null $primaryDosen */
        $primaryDosen = $primaryCode !== null ? $lecturersByCode->get($primaryCode) : null;

        $lecturerNames = collect($effectiveCodes)
            ->map(fn (string $code): string => $lecturersByCode->get($code)?->nama ?? $code)
            ->filter(fn (string $name): bool => trim($name) !== '')
            ->values()
            ->all();

        $resolvedLecturerName = $lecturerNames !== []
            ? implode(' / ', $lecturerNames)
            : (trim((string) ($mk->raw_dosen_1 ?? '')) ?: '-');

        $semesterText = trim((string) $mk->semester);
        $kelasText = trim((string) $mk->kelas);
        if ($semesterText !== '' && $kelasText !== '' && ! str_starts_with(mb_strtoupper($kelasText), mb_strtoupper($semesterText))) {
            $className = "{$semesterText}{$kelasText}";
        } else {
            $className = $kelasText !== '' ? $kelasText : ($semesterText !== '' ? $semesterText : '-');
        }

        /** @var StudyProgram|null $prodi */
        $prodi = $studyProgramsByCode->get(mb_strtoupper(trim((string) $mk->prodi)));

        return [
            'course' => [
                'id' => $mk->id,
                'code' => $mk->kode,
                'name' => $mk->nama,
                'sks' => (int) $mk->sks,
                'study_program' => $prodi ? [
                    'id' => $prodi->id,
                    'code' => $prodi->code,
                    'name' => $prodi->name,
                    'color_hex' => $prodi->color_hex,
                ] : [
                    'id' => 0,
                    'code' => $mk->prodi,
                    'name' => $mk->prodi,
                    'color_hex' => '#0101B7',
                ],
            ],
            'lecturer' => [
                'id' => $primaryDosen?->id ?? 0,
                'nip' => $primaryCode ?? '-',
                'name' => $resolvedLecturerName,
            ],
            'student_class' => [
                'id' => $mk->id,
                'name' => $className,
                'student_count' => 0,
            ],
        ];
    }
}
