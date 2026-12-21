<?php

namespace App\Modules\ScheduleChanges\Services;

use App\Models\User;
use App\Modules\Identity\Enums\UserRole;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\ScheduleChanges\Notifications\MergeRequestNotification;
use App\Modules\ScheduleChanges\Notifications\ScheduleChangeReminderNotification;
use App\Modules\ScheduleChanges\Notifications\ScheduleChangeStatusNotification;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class ScheduleChangeDeadlineService
{
    public function __construct(
        private readonly BusinessDayCalculator $businessDayCalculator,
        private readonly RoomAvailabilityService $availabilityService,
    ) {}

    /**
     * Process midpoint reminders for admins and expire overdue pending schedule changes.
     *
     * @return array{reminded: int, expired: int}
     */
    public function processDeadlines(?CarbonInterface $now = null): array
    {
        $currentTime = $now !== null ? Carbon::instance($now) : now();
        $expiredCount = 0;
        $remindedCount = 0;

        $overdueIds = ScheduleChange::query()
            ->where('status', ScheduleChange::STATUS_PENDING)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', $currentTime)
            ->pluck('id');

        foreach ($overdueIds as $changeId) {
            $expired = DB::transaction(function () use ($changeId): ?ScheduleChange {
                $locked = ScheduleChange::query()
                    ->with([
                        'requester',
                        'hostPj',
                        'targetRoom',
                        'scheduleRequirement.course',
                        'scheduleRequirement.studentClass',
                        'mergeTargetEntry.requirement.studentClass',
                    ])
                    ->whereKey($changeId)
                    ->lockForUpdate()
                    ->first();

                if ($locked === null || $locked->status !== ScheduleChange::STATUS_PENDING) {
                    return null;
                }

                $locked->update([
                    'status' => ScheduleChange::STATUS_EXPIRED,
                ]);

                return $locked;
            });

            if ($expired !== null) {
                $this->notifyExpired($expired);
                $expiredCount++;
            }
        }

        $reminderCandidates = ScheduleChange::query()
            ->with(['scheduleRequirement.course', 'scheduleRequirement.studentClass'])
            ->where('status', ScheduleChange::STATUS_PENDING)
            ->whereNotNull('expires_at')
            ->where('expires_at', '>', $currentTime)
            ->whereNull('midpoint_reminded_at')
            ->where('host_pj_status', '!=', ScheduleChange::HOST_STATUS_PENDING)
            ->get();

        if ($reminderCandidates->isNotEmpty()) {
            $admins = User::query()
                ->whereIn('role', [UserRole::SuperAdmin->value, UserRole::Akademik->value])
                ->where('is_active', true)
                ->get();

            foreach ($reminderCandidates as $candidate) {
                $windowStart = $candidate->host_pj_responded_at ?? $candidate->created_at;
                if ($windowStart === null || $candidate->expires_at === null) {
                    continue;
                }

                $midpoint = $this->businessDayCalculator->midpoint($windowStart, $candidate->expires_at);
                if ($currentTime->lt($midpoint)) {
                    continue;
                }

                $marked = DB::transaction(function () use ($candidate, $currentTime): bool {
                    $locked = ScheduleChange::query()
                        ->whereKey($candidate->id)
                        ->lockForUpdate()
                        ->first();

                    if (
                        $locked === null
                        || $locked->status !== ScheduleChange::STATUS_PENDING
                        || $locked->midpoint_reminded_at !== null
                    ) {
                        return false;
                    }

                    $locked->update([
                        'midpoint_reminded_at' => $currentTime,
                    ]);

                    return true;
                });

                if (! $marked) {
                    continue;
                }

                $courseCode = $candidate->scheduleRequirement?->course?->code ?? 'MK';
                $className = $candidate->scheduleRequirement?->studentClass?->name ?? '-';
                $expiresAtIso = $candidate->expires_at->toIso8601String();
                $title = "Pengingat: pengajuan perubahan jadwal {$courseCode} (Kelas {$className}) mendekati batas waktu persetujuan.";

                foreach ($admins as $admin) {
                    $admin->notify(new ScheduleChangeReminderNotification(
                        scheduleChangeId: $candidate->id,
                        changeType: $candidate->change_type,
                        courseCode: $courseCode,
                        className: $className,
                        expiresAtIso: $expiresAtIso,
                        title: $title,
                    ));
                }

                $remindedCount++;
            }
        }

        return [
            'reminded' => $remindedCount,
            'expired' => $expiredCount,
        ];
    }

    private function notifyExpired(ScheduleChange $change): void
    {
        $requester = $change->requester;
        $course = $change->scheduleRequirement?->course;
        $studentClass = $change->scheduleRequirement?->studentClass;
        $room = $change->targetRoom;

        if ($requester === null || $course === null || $studentClass === null || $room === null) {
            return;
        }

        $roomCode = $room->short_code ?? $room->code;
        $startShort = $this->availabilityService->formatShortTime($change->target_start_time);
        $endShort = $this->availabilityService->formatShortTime($change->target_end_time);

        if ($change->is_merge_request) {
            $hostClassName = $change->mergeTargetEntry?->requirement?->studentClass?->name ?? '-';
            $title = "Pengajuan gabung kelas {$course->code} ({$studentClass->name} & {$hostClassName}) di {$roomCode} kedaluwarsa karena melewati batas waktu respons.";

            $notification = new MergeRequestNotification(
                scheduleChangeId: $change->id,
                event: 'expired',
                changeType: $change->change_type,
                courseCode: $course->code,
                courseName: $course->name,
                guestClassName: $studentClass->name,
                hostClassName: $hostClassName,
                targetRoomCode: $roomCode,
                targetDate: $change->target_date?->toDateString(),
                targetDayOfWeek: $change->target_day_of_week,
                targetStartTime: $startShort,
                targetEndTime: $endShort,
                reason: null,
                title: $title,
            );

            $requester->notify($notification);
            if ($change->hostPj !== null && $change->host_pj_user_id !== $change->requested_by) {
                $change->hostPj->notify($notification);
            }

            return;
        }

        $typeLabel = $change->change_type === ScheduleChange::TYPE_TEMPORARY ? 'pindah sementara' : 'pindah permanen';
        $title = "Pengajuan {$typeLabel} {$course->code} (Kelas {$studentClass->name}) ke {$roomCode} kedaluwarsa karena melewati batas waktu respons.";

        $requester->notify(new ScheduleChangeStatusNotification(
            scheduleChangeId: $change->id,
            changeType: $change->change_type,
            status: ScheduleChange::STATUS_EXPIRED,
            courseCode: $course->code,
            courseName: $course->name,
            className: $studentClass->name,
            targetRoomCode: $roomCode,
            targetDate: $change->target_date?->toDateString(),
            targetDayOfWeek: $change->target_day_of_week,
            targetStartTime: $startShort,
            targetEndTime: $endShort,
            rejectionReason: null,
            title: $title,
        ));
    }
}
