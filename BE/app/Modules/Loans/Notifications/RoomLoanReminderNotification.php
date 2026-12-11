<?php

namespace App\Modules\Loans\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class RoomLoanReminderNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly int $roomLoanId,
        private readonly string $status,
        private readonly string $eventName,
        private readonly string $organizationName,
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
            'type' => 'room_loan_admin_reminder',
            'room_loan_id' => $this->roomLoanId,
            'status' => $this->status,
            'event_name' => $this->eventName,
            'organization_name' => $this->organizationName,
            'expires_at' => $this->expiresAtIso,
            'title' => $this->title,
        ];
    }
}
