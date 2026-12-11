<?php

namespace App\Modules\Loans\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class RoomLoanStatusNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly int $roomLoanId,
        private readonly string $status,
        private readonly string $statusLabel,
        private readonly string $eventName,
        private readonly string $roomCode,
        private readonly ?string $bookingDate,
        private readonly ?string $startTime,
        private readonly ?string $endTime,
        private readonly ?string $approvalCode,
        private readonly ?string $revisionStage,
        private readonly ?string $revisionNote,
        private readonly ?string $rejectionReason,
        private readonly ?string $sikDeadlineAt,
        private readonly ?string $expiresAt,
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
            'type' => 'room_loan_status',
            'room_loan_id' => $this->roomLoanId,
            'status' => $this->status,
            'status_label' => $this->statusLabel,
            'event_name' => $this->eventName,
            'room_code' => $this->roomCode,
            'booking_date' => $this->bookingDate,
            'start_time' => $this->startTime,
            'end_time' => $this->endTime,
            'approval_code' => $this->approvalCode,
            'revision_stage' => $this->revisionStage,
            'revision_note' => $this->revisionNote,
            'rejection_reason' => $this->rejectionReason,
            'sik_deadline_at' => $this->sikDeadlineAt,
            'expires_at' => $this->expiresAt,
            'title' => $this->title,
        ];
    }
}
