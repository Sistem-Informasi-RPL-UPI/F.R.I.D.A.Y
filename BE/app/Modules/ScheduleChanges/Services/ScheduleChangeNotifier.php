<?php

namespace App\Modules\ScheduleChanges\Services;

use App\Models\User;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\ScheduleChanges\Notifications\MergeRequestNotification;
use App\Modules\ScheduleChanges\Notifications\ScheduleChangeStatusNotification;

final class ScheduleChangeNotifier
{
    public function __construct(private readonly RoomAvailabilityService $availabilityService) {}

    public function notifyRequesterStatus(ScheduleChange $change): void
    {
        $requester = $change->requester;
        $requirement = $change->scheduleRequirement;
        $course = $requirement?->course;
        $studentClass = $requirement?->studentClass;
        $room = $change->targetRoom;

        if ($requester === null || $course === null || $studentClass === null || $room === null) {
            return;
        }

        $typeLabel = $change->change_type === ScheduleChange::TYPE_TEMPORARY ? 'pindah sementara' : 'pindah permanen';
        $roomCode = $room->short_code ?? $room->code;
        $startShort = $this->availabilityService->formatShortTime($change->target_start_time);
        $endShort = $this->availabilityService->formatShortTime($change->target_end_time);

        $title = match ($change->status) {
            ScheduleChange::STATUS_APPROVED => "Pengajuan {$typeLabel} {$course->code} (Kelas {$studentClass->name}) ke {$roomCode} disetujui oleh Admin.",
            ScheduleChange::STATUS_REJECTED => "Pengajuan {$typeLabel} {$course->code} (Kelas {$studentClass->name}) ke {$roomCode} ditolak oleh Admin.",
            default => "Pembaruan {$typeLabel} {$course->code} (Kelas {$studentClass->name}) ke {$roomCode}.",
        };

        $message = $change->status === ScheduleChange::STATUS_REJECTED && $change->rejection_reason
            ? sprintf('%s • Alasan: %s', "{$course->name} (Ruang {$roomCode})", $change->rejection_reason)
            : sprintf(
                '%s • Ruang %s, %s–%s WIB',
                $course->name,
                $roomCode,
                $startShort,
                $endShort,
            );

        $requester->notify(new ScheduleChangeStatusNotification(
            scheduleChangeId: $change->id,
            changeType: $change->change_type,
            status: $change->status,
            courseCode: $course->code,
            courseName: $course->name,
            className: $studentClass->name,
            targetRoomCode: $roomCode,
            targetDate: $change->target_date?->toDateString(),
            targetDayOfWeek: $change->target_day_of_week,
            targetStartTime: $startShort,
            targetEndTime: $endShort,
            rejectionReason: $change->rejection_reason,
            title: $title,
            message: $message,
        ));
    }

    public function notifyMergeEvent(
        ScheduleChange $change,
        User $recipient,
        string $event,
        ?string $reason,
    ): void {
        $course = $change->scheduleRequirement?->course;
        $guestClass = $change->scheduleRequirement?->studentClass;
        $hostClass = $change->mergeTargetEntry?->requirement?->studentClass;
        $room = $change->targetRoom;

        if ($course === null || $guestClass === null || $room === null) {
            return;
        }

        $roomCode = $room->short_code ?? $room->code;
        $hostClassName = $hostClass?->name ?? '-';

        $title = match ($event) {
            'requested' => "Kelas {$guestClass->name} mengajukan gabung kelas {$course->code} ke ruangan {$roomCode} bersama kelas {$hostClassName}.",
            'host_approved' => "PJ kelas {$hostClassName} menyetujui pengajuan gabung kelas {$course->code} ({$guestClass->name}); menunggu persetujuan admin.",
            'host_rejected' => "PJ kelas {$hostClassName} menolak pengajuan gabung kelas {$course->code} ({$guestClass->name}).",
            'admin_approved' => "Admin menyetujui penggabungan kelas {$course->code} ({$guestClass->name} & {$hostClassName}) di {$roomCode}.",
            'admin_rejected' => "Admin menolak penggabungan kelas {$course->code} ({$guestClass->name} & {$hostClassName}) di {$roomCode}.",
            default => "Pembaruan status penggabungan kelas {$course->code} ({$guestClass->name}).",
        };

        $recipient->notify(new MergeRequestNotification(
            scheduleChangeId: $change->id,
            event: $event,
            changeType: $change->change_type,
            courseCode: $course->code,
            courseName: $course->name,
            guestClassName: $guestClass->name,
            hostClassName: $hostClassName,
            targetRoomCode: $roomCode,
            targetDate: $change->target_date?->toDateString(),
            targetDayOfWeek: $change->target_day_of_week,
            targetStartTime: $this->availabilityService->formatShortTime($change->target_start_time),
            targetEndTime: $this->availabilityService->formatShortTime($change->target_end_time),
            reason: $reason,
            title: $title,
        ));
    }
}
