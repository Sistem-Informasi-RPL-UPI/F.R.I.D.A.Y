<?php

namespace App\Modules\ScheduleChanges\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class MergeRequestNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly int $scheduleChangeId,
        private readonly string $event,
        private readonly string $changeType,
        private readonly string $courseCode,
        private readonly string $courseName,
        private readonly string $guestClassName,
        private readonly string $hostClassName,
        private readonly string $targetRoomCode,
        private readonly ?string $targetDate,
        private readonly int $targetDayOfWeek,
        private readonly string $targetStartTime,
        private readonly string $targetEndTime,
        private readonly ?string $reason,
        private readonly string $title,
    ) {}

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'schedule_change_merge',
            'schedule_change_id' => $this->scheduleChangeId,
            'event' => $this->event,
            'change_type' => $this->changeType,
            'course_code' => $this->courseCode,
            'course_name' => $this->courseName,
            'guest_class_name' => $this->guestClassName,
            'host_class_name' => $this->hostClassName,
            'target_room_code' => $this->targetRoomCode,
            'target_date' => $this->targetDate,
            'target_day_of_week' => $this->targetDayOfWeek,
            'target_start_time' => $this->targetStartTime,
            'target_end_time' => $this->targetEndTime,
            'reason' => $this->reason,
            'title' => $this->title,
        ];
    }
}
