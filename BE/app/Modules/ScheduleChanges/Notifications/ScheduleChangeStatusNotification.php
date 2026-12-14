<?php

namespace App\Modules\ScheduleChanges\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class ScheduleChangeStatusNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly int $scheduleChangeId,
        private readonly string $changeType,
        private readonly string $status,
        private readonly string $courseCode,
        private readonly string $courseName,
        private readonly string $className,
        private readonly string $targetRoomCode,
        private readonly ?string $targetDate,
        private readonly int $targetDayOfWeek,
        private readonly string $targetStartTime,
        private readonly string $targetEndTime,
        private readonly ?string $rejectionReason,
        private readonly string $title,
        private readonly ?string $message = null,
    ) {}

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        $fallbackMessage = sprintf(
            '%s (Kelas %s) • Ruang %s, %s–%s WIB',
            $this->courseName,
            $this->className,
            $this->targetRoomCode,
            $this->targetStartTime,
            $this->targetEndTime,
        );

        return [
            'type' => 'schedule_change_status',
            'schedule_change_id' => $this->scheduleChangeId,
            'change_type' => $this->changeType,
            'status' => $this->status,
            'course_code' => $this->courseCode,
            'course_name' => $this->courseName,
            'class_name' => $this->className,
            'target_room_code' => $this->targetRoomCode,
            'target_date' => $this->targetDate,
            'target_day_of_week' => $this->targetDayOfWeek,
            'target_start_time' => $this->targetStartTime,
            'target_end_time' => $this->targetEndTime,
            'rejection_reason' => $this->rejectionReason,
            'title' => $this->title,
            'message' => $this->message ?? $fallbackMessage,
        ];
    }
}
