<?php

namespace App\Modules\ScheduleChanges\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class PjAssignmentStatusNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly int $pjAssignmentId,
        private readonly int $scheduleRequirementId,
        private readonly string $status,
        private readonly string $courseCode,
        private readonly string $courseName,
        private readonly string $className,
        private readonly ?string $rejectionReason,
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
            'type' => 'pj_assignment_status',
            'pj_assignment_id' => $this->pjAssignmentId,
            'schedule_requirement_id' => $this->scheduleRequirementId,
            'status' => $this->status,
            'course_code' => $this->courseCode,
            'course_name' => $this->courseName,
            'class_name' => $this->className,
            'rejection_reason' => $this->rejectionReason,
            'title' => $this->title,
        ];
    }
}
