<?php

namespace App\Modules\Loans\Services;

use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class RoomLoanDeadlineService
{
    public function __construct(
        private readonly OrganizationRoomLoanService $loanService,
        private readonly ?ItemAvailabilityService $itemAvailabilityService = null,
    ) {}

    /**
     * Expire unsubmitted/unrevised submissions once event start_at is reached.
     *
     * @return array{reminded: int, expired: int, completed: int}
     */
    public function processDeadlines(?CarbonInterface $now = null): array
    {
        $currentTime = $now !== null ? Carbon::instance($now) : now();
        $expiredCount = $this->expireOverdueLoans($currentTime);

        return [
            'reminded' => 0,
            'expired' => $expiredCount,
            'completed' => 0,
        ];
    }

    private function expireOverdueLoans(Carbon $currentTime): int
    {
        $expirableStatuses = RoomLoanStatus::expirableValues();

        $overdueIds = RoomLoan::query()
            ->whereIn('status', $expirableStatuses)
            ->where(function ($query) use ($currentTime): void {
                $query->where(function ($q) use ($currentTime): void {
                    $q->whereNotNull('start_at')
                        ->where('start_at', '<=', $currentTime);
                })->orWhere(function ($q) use ($currentTime): void {
                    $q->whereNull('start_at')
                        ->whereNotNull('expires_at')
                        ->where('expires_at', '<=', $currentTime);
                });
            })
            ->pluck('id');

        $count = 0;
        foreach ($overdueIds as $loanId) {
            /** @var array{loan: RoomLoan, previous_status: string}|null $result */
            $result = DB::transaction(function () use ($loanId, $expirableStatuses, $currentTime): ?array {
                $locked = RoomLoan::query()
                    ->with(['user', 'room', 'itemLoans'])
                    ->whereKey($loanId)
                    ->lockForUpdate()
                    ->first();

                if ($locked === null || ! in_array($locked->status, $expirableStatuses, true)) {
                    return null;
                }

                $deadline = $locked->start_at ?? $locked->expires_at;
                if ($deadline === null || $deadline->gt($currentTime)) {
                    return null;
                }

                $previousStatus = (string) $locked->status;

                $locked->update([
                    'status' => RoomLoanStatus::Expired->value,
                    'expires_at' => null,
                    'midpoint_reminded_at' => null,
                ]);

                $locked->itemLoans()->update(['status' => 'cancelled']);

                $affectedItemIds = $locked->itemLoans
                    ->pluck('item_id')
                    ->map(fn ($id): int => (int) $id)
                    ->all();
                if ($affectedItemIds !== []) {
                    ($this->itemAvailabilityService ?? app(ItemAvailabilityService::class))
                        ->syncItemsAvailableStock($affectedItemIds);
                }

                return [
                    'loan' => $locked->fresh(['user', 'room', 'itemLoans']) ?? $locked,
                    'previous_status' => $previousStatus,
                ];
            });

            if ($result !== null) {
                $expiredLoan = $result['loan'];
                $roomCode = $expiredLoan->room?->short_code ?? $expiredLoan->room?->code;
                $hasItems = $expiredLoan->itemLoans->isNotEmpty();
                $targetLabel = match (true) {
                    $roomCode !== null && $hasItems => "{$roomCode} & Barang",
                    $roomCode !== null => $roomCode,
                    default => 'Barang',
                };
                $eventName = $expiredLoan->event_name ?? $expiredLoan->purpose;
                $stageLabel = $result['previous_status'] === RoomLoanStatus::NeedsRevision->value
                    ? 'unggah ulang revisi dokumen final'
                    : 'unggah dokumen final';

                $this->loanService->sendStatusNotification(
                    $expiredLoan,
                    "Pengajuan peminjaman {$targetLabel} untuk \"{$eventName}\" kedaluwarsa karena belum {$stageLabel} hingga waktu kegiatan dimulai. Slot dan stok telah dilepaskan.",
                );
                $count++;
            }
        }

        return $count;
    }
}
