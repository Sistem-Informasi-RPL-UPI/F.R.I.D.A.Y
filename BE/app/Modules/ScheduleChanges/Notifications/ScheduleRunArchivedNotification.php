<?php

namespace App\Modules\ScheduleChanges\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class ScheduleRunArchivedNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly int $scheduleChangeId,
        private readonly int $previousScheduleRunId,
        private readonly int $newScheduleRunId,
        private readonly string $action,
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
            'type' => 'schedule_run_archived',
            'schedule_change_id' => $this->scheduleChangeId,
            'previous_schedule_run_id' => $this->previousScheduleRunId,
            'new_schedule_run_id' => $this->newScheduleRunId,
            'action' => $this->action,
            'title' => $this->title,
        ];
    }
}
