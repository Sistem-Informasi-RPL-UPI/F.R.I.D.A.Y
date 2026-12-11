<?php

namespace App\Modules\Loans\Enums;

enum RoomLoanStatus: string
{
    case PendingVerification = 'pending_verification';
    case NeedsRevision = 'needs_revision';
    case AwaitingSik = 'awaiting_sik';
    case VerifyingSik = 'verifying_sik';
    case Approved = 'approved';
    case Completed = 'completed';
    case Rejected = 'rejected';
    case Cancelled = 'cancelled';
    case Expired = 'expired';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * Statuses that actively hold the requested room time slot.
     *
     * @return list<string>
     */
    public static function holdingValues(): array
    {
        return [
            self::PendingVerification->value,
            self::NeedsRevision->value,
            self::AwaitingSik->value,
            self::VerifyingSik->value,
            self::Approved->value,
        ];
    }

    /**
     * Statuses whose room time slot has been released.
     *
     * @return list<string>
     */
    public static function releasedValues(): array
    {
        return [
            self::Completed->value,
            self::Rejected->value,
            self::Cancelled->value,
            self::Expired->value,
        ];
    }

    /**
     * Statuses that can be cancelled by the owning organization.
     *
     * @return list<string>
     */
    public static function cancellableValues(): array
    {
        return self::holdingValues();
    }

    public function isHoldingSlot(): bool
    {
        return in_array($this->value, self::holdingValues(), true);
    }

    public function label(): string
    {
        return match ($this) {
            self::PendingVerification => 'Menunggu Verifikasi',
            self::NeedsRevision => 'Perlu Revisi',
            self::AwaitingSik => 'Menunggu SIK',
            self::VerifyingSik => 'Verifikasi SIK',
            self::Approved => 'Disetujui',
            self::Completed => 'Selesai',
            self::Rejected => 'Ditolak',
            self::Cancelled => 'Dibatalkan',
            self::Expired => 'Kedaluwarsa',
        };
    }
}
