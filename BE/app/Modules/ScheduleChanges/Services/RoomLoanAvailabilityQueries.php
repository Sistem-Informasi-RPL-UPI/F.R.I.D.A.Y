<?php

namespace App\Modules\ScheduleChanges\Services;

use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use Illuminate\Support\Collection;

final class RoomLoanAvailabilityQueries
{
    /**
     * @return Collection<int, RoomLoan>
     */
    public function loadHoldingRoomLoansForDate(int $roomId, string $dateString, ?int $ignoreRoomLoanId): Collection
    {
        return RoomLoan::query()
            ->with(['user:id,name,nim_nip'])
            ->whereNotNull('room_id')
            ->where('room_id', $roomId)
            ->whereIn('status', RoomLoanStatus::blockingValues())
            ->when(
                $ignoreRoomLoanId !== null,
                fn ($query) => $query->whereKeyNot($ignoreRoomLoanId),
            )
            ->where(function ($query) use ($dateString): void {
                $query->whereDate('booking_date', $dateString)
                    ->orWhereHas('extraDates', fn ($dates) => $dates->where('booking_date', $dateString))
                    ->orWhere(function ($legacyQuery) use ($dateString): void {
                        $legacyQuery->whereNull('booking_date')
                            ->whereDate('start_at', '<=', $dateString)
                            ->whereDate('end_at', '>=', $dateString);
                    });
            })
            ->get();
    }

    /**
     * @return Collection<int, RoomLoan>
     */
    public function loadUpcomingHoldingRoomLoans(
        int $roomId,
        string $refDateString,
        ?int $ignoreRoomLoanId,
    ): Collection {
        return RoomLoan::query()
            ->with(['user:id,name,nim_nip', 'extraDates'])
            ->whereNotNull('room_id')
            ->where('room_id', $roomId)
            ->whereIn('status', RoomLoanStatus::blockingValues())
            ->when(
                $ignoreRoomLoanId !== null,
                fn ($query) => $query->whereKeyNot($ignoreRoomLoanId),
            )
            ->where(function ($query) use ($refDateString): void {
                $query->whereDate('booking_date', '>=', $refDateString)
                    ->orWhereHas('extraDates', fn ($dates) => $dates->where('booking_date', '>=', $refDateString))
                    ->orWhere(function ($legacyQuery) use ($refDateString): void {
                        $legacyQuery->whereNull('booking_date')
                            ->whereDate('end_at', '>=', $refDateString);
                    });
            })
            ->get();
    }
}
