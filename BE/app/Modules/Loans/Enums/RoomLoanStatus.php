<?php

namespace App\Modules\Loans\Enums;

enum RoomLoanStatus: string
{
    case AwaitingFinalDocument = 'awaiting_final_document';
    case PendingArchiveVerification = 'pending_archive_verification';
    case NeedsRevision = 'needs_revision';
    case AwaitingItemReturn = 'awaiting_item_return';
    case Completed = 'completed';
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
     * Active non-finalized statuses still progressing through administration/return.
     *
     * @return list<string>
     */
    public static function holdingValues(): array
    {
        return [
            self::AwaitingFinalDocument->value,
            self::PendingArchiveVerification->value,
            self::NeedsRevision->value,
            self::AwaitingItemReturn->value,
        ];
    }

    /**
     * All statuses that block room time slots and item stock during their [start_at, end_at] window.
     * Includes Completed so early archival before event day never allows double-booking.
     *
     * @return list<string>
     */
    public static function blockingValues(): array
    {
        return [
            ...self::holdingValues(),
            self::Completed->value,
        ];
    }

    /**
     * Statuses whose room slot and item stock have been released.
     *
     * @return list<string>
     */
    public static function releasedValues(): array
    {
        return [
            self::Cancelled->value,
            self::Expired->value,
        ];
    }

    /**
     * Statuses that can be cancelled before archive completion.
     *
     * @return list<string>
     */
    public static function cancellableValues(): array
    {
        return [
            self::AwaitingFinalDocument->value,
            self::PendingArchiveVerification->value,
            self::NeedsRevision->value,
        ];
    }

    /**
     * Statuses that expire automatically once the event start time is reached without final upload.
     *
     * @return list<string>
     */
    public static function expirableValues(): array
    {
        return [
            self::AwaitingFinalDocument->value,
            self::NeedsRevision->value,
        ];
    }

    public function isHoldingSlot(): bool
    {
        return in_array($this->value, self::blockingValues(), true);
    }

    public function label(): string
    {
        return match ($this) {
            self::AwaitingFinalDocument => 'Menunggu Dokumen Final',
            self::PendingArchiveVerification => 'Menunggu Verifikasi Arsip',
            self::NeedsRevision => 'Perlu Revisi',
            self::AwaitingItemReturn => 'Menunggu Pengembalian Barang',
            self::Completed => 'Selesai',
            self::Cancelled => 'Dibatalkan',
            self::Expired => 'Kedaluwarsa',
        };
    }
}
