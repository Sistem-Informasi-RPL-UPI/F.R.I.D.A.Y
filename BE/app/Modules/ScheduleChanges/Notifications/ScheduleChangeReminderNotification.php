<?php

namespace App\Modules\ScheduleChanges\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class ScheduleChangeReminderNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly int $scheduleChangeId,
        private readonly string $changeType,
        private readonly string $courseCode,
        private readonly string $className,
        private readonly string $expiresAtIso,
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
            'type' => 'schedule_change_admin_reminder',
            'schedule_change_id' => $this->scheduleChangeId,
            'change_type' => $this->changeType,
            'course_code' => $this->courseCode,
            'class_name' => $this->className,
            'expires_at' => $this->expiresAtIso,
            'title' => $this->title,
        ];
    }
}
