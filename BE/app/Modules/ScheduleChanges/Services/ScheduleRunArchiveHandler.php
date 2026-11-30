<?php

namespace App\Modules\ScheduleChanges\Services;

use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\ScheduleChanges\Notifications\ScheduleRunArchivedNotification;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRun;

class ScheduleRunArchiveHandler
{
    /**
     * Archive previously approved ScheduleRuns in the same academic period and
     * handle any schedule_changes referencing their schedule_entries.
     */
    public function archivePreviousApprovedRuns(ScheduleRun $newApprovedRun): void
    {
        $previousRuns = ScheduleRun::query()
            ->where('academic_period_id', $newApprovedRun->academic_period_id)
            ->where('status', 'approved')
            ->whereKeyNot($newApprovedRun->id)
            ->get();

        if ($previousRuns->isEmpty()) {
            return;
        }

        $oldRunIds = $previousRuns->pluck('id');

        ScheduleRun::query()
            ->whereIn('id', $oldRunIds)
            ->update(['status' => 'archived']);

        $entryRunMap = ScheduleEntry::query()
            ->whereIn('schedule_run_id', $oldRunIds)
            ->pluck('schedule_run_id', 'id');

        if ($entryRunMap->isEmpty()) {
            return;
        }

        $oldEntryIds = $entryRunMap->keys();
        $todayString = now()->toDateString();
        $yesterdayString = now()->subDay()->toDateString();

        $pendingChanges = ScheduleChange::query()
            ->with(['requester', 'hostPj', 'scheduleRequirement.course'])
            ->whereIn('schedule_entry_id', $oldEntryIds)
            ->where('status', ScheduleChange::STATUS_PENDING)
            ->get();

        foreach ($pendingChanges as $change) {
            $previousRunId = (int) ($entryRunMap->get($change->schedule_entry_id) ?? 0);
            $change->update([
                'status' => ScheduleChange::STATUS_CANCELLED,
                'rejection_reason' => 'Jadwal resmi periode ini diperbarui oleh admin; pengajuan pada versi jadwal sebelumnya dibatalkan otomatis.',
                'reviewed_at' => now(),
            ]);

            $courseCode = $change->scheduleRequirement?->course?->code ?? 'Mata Kuliah';
            $title = "Pengajuan perubahan jadwal {$courseCode} dibatalkan otomatis karena jadwal resmi periode ini telah diperbarui.";

            if ($change->requester !== null) {
                $change->requester->notify(new ScheduleRunArchivedNotification(
                    scheduleChangeId: $change->id,
                    previousScheduleRunId: $previousRunId,
                    newScheduleRunId: $newApprovedRun->id,
                    action: 'auto_cancelled',
                    title: $title,
                ));
            }

            if ($change->hostPj !== null && $change->host_pj_user_id !== $change->requested_by) {
                $change->hostPj->notify(new ScheduleRunArchivedNotification(
                    scheduleChangeId: $change->id,
                    previousScheduleRunId: $previousRunId,
                    newScheduleRunId: $newApprovedRun->id,
                    action: 'auto_cancelled',
                    title: $title,
                ));
            }
        }

        $approvedChanges = ScheduleChange::query()
            ->with(['requester', 'scheduleRequirement.course'])
            ->whereIn('schedule_entry_id', $oldEntryIds)
            ->where('status', ScheduleChange::STATUS_APPROVED)
            ->where(function ($query) use ($todayString): void {
                $query->where(function ($tempQuery) use ($todayString): void {
                    $tempQuery->where('change_type', ScheduleChange::TYPE_TEMPORARY)
                        ->whereDate('target_date', '>=', $todayString);
                })->orWhere(function ($permQuery) use ($todayString): void {
                    $permQuery->where('change_type', ScheduleChange::TYPE_PERMANENT)
                        ->where(function ($untilQuery) use ($todayString): void {
                            $untilQuery->whereNull('effective_until')
                                ->orWhereDate('effective_until', '>=', $todayString);
                        });
                });
            })
            ->get();

        foreach ($approvedChanges as $change) {
            $previousRunId = (int) ($entryRunMap->get($change->schedule_entry_id) ?? 0);

            if ($change->change_type === ScheduleChange::TYPE_PERMANENT) {
                $closedUntil = $change->effective_from !== null && $change->effective_from->toDateString() > $yesterdayString
                    ? $change->effective_from->copy()->subDay()->toDateString()
                    : $yesterdayString;

                $change->update([
                    'effective_until' => $closedUntil,
                ]);
            }

            if ($change->requester !== null) {
                $courseCode = $change->scheduleRequirement?->course?->code ?? 'Mata Kuliah';
                $change->requester->notify(new ScheduleRunArchivedNotification(
                    scheduleChangeId: $change->id,
                    previousScheduleRunId: $previousRunId,
                    newScheduleRunId: $newApprovedRun->id,
                    action: 'superseded_by_new_schedule',
                    title: "Jadwal resmi {$courseCode} diperbarui oleh admin; perubahan jadwal pada versi sebelumnya kini diarsipkan.",
                ));
            }
        }
    }
}
