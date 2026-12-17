<?php

namespace App\Modules\ScheduleChanges\Services;

use App\Modules\Academic\Models\TimeSlot;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRun;
use Illuminate\Support\Collection;

final class ScheduleAvailabilityQueries
{
    /**
     * @return Collection<int, Collection<int, TimeSlot>>
     */
    public function loadActiveTimeSlotsByDay(): Collection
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
    public function loadApprovedRunEntries(ScheduleRun $approvedRun): Collection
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
    public function loadRunScheduleChanges(Collection $entryIds, ?int $ignoreScheduleChangeId): Collection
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
}
