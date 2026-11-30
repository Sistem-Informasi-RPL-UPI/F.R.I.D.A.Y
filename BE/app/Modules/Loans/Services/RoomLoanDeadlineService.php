<?php

namespace App\Modules\Loans\Services;

use App\Models\User;
use App\Modules\Identity\Enums\UserRole;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Notifications\RoomLoanReminderNotification;
use App\Modules\ScheduleChanges\Services\BusinessDayCalculator;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class RoomLoanDeadlineService
{
    public function __construct(
        private readonly BusinessDayCalculator $businessDayCalculator,
        private readonly OrganizationRoomLoanService $loanService,
    ) {}

    /**
     * Auto-complete finished bookings, expire overdue workflow steps, and send midpoint admin reminders.
     *
     * @return array{reminded: int, expired: int, completed: int}
     */
    public function processDeadlines(?CarbonInterface $now = null): array
    {
        $currentTime = $now !== null ? Carbon::instance($now) : now();
        $completedCount = $this->completeFinishedLoans($currentTime);
        $expiredCount = $this->expireOverdueLoans($currentTime);
        $remindedCount = $this->sendAdminMidpointReminders($currentTime);

        return [
            'reminded' => $remindedCount,
            'expired' => $expiredCount,
            'completed' => $completedCount,
        ];
    }

    private function completeFinishedLoans(Carbon $currentTime): int
    {
        $completedIds = RoomLoan::query()
            ->where('status', RoomLoanStatus::Approved->value)
            ->whereNotNull('end_at')
            ->where('end_at', '<=', $currentTime)
            ->pluck('id');

        $count = 0;
        foreach ($completedIds as $loanId) {
            $completed = DB::transaction(function () use ($loanId, $currentTime): ?RoomLoan {
                $locked = RoomLoan::query()
                    ->with(['user', 'room'])
                    ->whereKey($loanId)
                    ->lockForUpdate()
                    ->first();

                if (
                    $locked === null
                    || $locked->status !== RoomLoanStatus::Approved->value
                    || $locked->end_at === null
                    || $locked->end_at->gt($currentTime)
                ) {
                    return null;
                }

                $locked->update([
                    'status' => RoomLoanStatus::Completed->value,
                    'expires_at' => null,
                    'midpoint_reminded_at' => null,
                ]);

                return $locked->fresh(['user', 'room']);
            });

            if ($completed !== null) {
                $roomCode = $completed->room?->short_code ?? $completed->room?->code ?? 'Ruangan';
                $eventName = $completed->event_name ?? $completed->purpose;
                $this->loanService->sendStatusNotification(
                    $completed,
                    "Pelaksanaan kegiatan \"{$eventName}\" di {$roomCode} telah selesai.",
                );
                $count++;
            }
        }

        return $count;
    }

    private function expireOverdueLoans(Carbon $currentTime): int
    {
        $expirableStatuses = [
            RoomLoanStatus::PendingVerification->value,
            RoomLoanStatus::NeedsRevision->value,
            RoomLoanStatus::AwaitingSik->value,
            RoomLoanStatus::VerifyingSik->value,
        ];

        $overdueIds = RoomLoan::query()
            ->whereIn('status', $expirableStatuses)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', $currentTime)
            ->pluck('id');

        $count = 0;
        foreach ($overdueIds as $loanId) {
            /** @var array{loan: RoomLoan, previous_status: string}|null $result */
            $result = DB::transaction(function () use ($loanId, $expirableStatuses, $currentTime): ?array {
                $locked = RoomLoan::query()
                    ->with(['user', 'room'])
                    ->whereKey($loanId)
                    ->lockForUpdate()
                    ->first();

                if (
                    $locked === null
                    || ! in_array($locked->status, $expirableStatuses, true)
                    || $locked->expires_at === null
                    || $locked->expires_at->gt($currentTime)
                ) {
                    return null;
                }

                $previousStatus = (string) $locked->status;

                $locked->update([
                    'status' => RoomLoanStatus::Expired->value,
                    'midpoint_reminded_at' => null,
                ]);

                return [
                    'loan' => $locked->fresh(['user', 'room']) ?? $locked,
                    'previous_status' => $previousStatus,
                ];
            });

            if ($result !== null) {
                $expiredLoan = $result['loan'];
                $roomCode = $expiredLoan->room?->short_code ?? $expiredLoan->room?->code ?? 'Ruangan';
                $eventName = $expiredLoan->event_name ?? $expiredLoan->purpose;
                $stageLabel = match ($result['previous_status']) {
                    RoomLoanStatus::PendingVerification->value => 'verifikasi awal',
                    RoomLoanStatus::NeedsRevision->value => 'revisi berkas',
                    RoomLoanStatus::AwaitingSik->value => 'upload scan SIK',
                    RoomLoanStatus::VerifyingSik->value => 'verifikasi SIK',
                    default => 'pemrosesan',
                };

                $this->loanService->sendStatusNotification(
                    $expiredLoan,
                    "Pengajuan peminjaman {$roomCode} untuk \"{$eventName}\" kedaluwarsa karena melewati batas waktu {$stageLabel}. Slot ruangan telah dilepaskan.",
                );
                $count++;
            }
        }

        return $count;
    }

    private function sendAdminMidpointReminders(Carbon $currentTime): int
    {
        $reviewStatuses = [
            RoomLoanStatus::PendingVerification->value,
            RoomLoanStatus::VerifyingSik->value,
        ];

        $candidates = RoomLoan::query()
            ->with(['user:id,name', 'room'])
            ->whereIn('status', $reviewStatuses)
            ->whereNotNull('expires_at')
            ->where('expires_at', '>', $currentTime)
            ->whereNull('midpoint_reminded_at')
            ->get();

        if ($candidates->isEmpty()) {
            return 0;
        }

        $admins = User::query()
            ->where('role', UserRole::Admin->value)
            ->where('is_active', true)
            ->get();

        if ($admins->isEmpty()) {
            return 0;
        }

        $count = 0;
        foreach ($candidates as $candidate) {
            $windowStart = $candidate->status === RoomLoanStatus::VerifyingSik->value
                ? ($candidate->sik_submitted_at ?? $candidate->updated_at ?? $candidate->created_at)
                : ($candidate->updated_at ?? $candidate->created_at);

            if ($windowStart === null || $candidate->expires_at === null) {
                continue;
            }

            $midpoint = $this->businessDayCalculator->midpoint($windowStart, $candidate->expires_at);
            if ($currentTime->lt($midpoint)) {
                continue;
            }

            $marked = DB::transaction(function () use ($candidate, $reviewStatuses, $currentTime): bool {
                $locked = RoomLoan::query()
                    ->whereKey($candidate->id)
                    ->lockForUpdate()
                    ->first();

                if (
                    $locked === null
                    || ! in_array($locked->status, $reviewStatuses, true)
                    || $locked->midpoint_reminded_at !== null
                ) {
                    return false;
                }

                $locked->update([
                    'midpoint_reminded_at' => $currentTime,
                ]);

                return true;
            });

            if (! $marked) {
                continue;
            }

            $eventName = (string) ($candidate->event_name ?? $candidate->purpose);
            $orgName = (string) ($candidate->organization_name ?? $candidate->user?->name ?? 'Organisasi');
            $roomCode = $candidate->room?->short_code ?? $candidate->room?->code ?? 'Ruangan';
            $stageLabel = $candidate->status === RoomLoanStatus::VerifyingSik->value
                ? 'verifikasi SIK'
                : 'verifikasi awal';
            $expiresAtIso = $candidate->expires_at->toIso8601String();
            $title = "Pengingat: pengajuan peminjaman {$roomCode} oleh {$orgName} (\"{$eventName}\") mendekati batas waktu {$stageLabel}.";

            foreach ($admins as $admin) {
                $admin->notify(new RoomLoanReminderNotification(
                    roomLoanId: $candidate->id,
                    status: (string) $candidate->status,
                    eventName: $eventName,
                    organizationName: $orgName,
                    expiresAtIso: $expiresAtIso,
                    title: $title,
                ));
            }

            $count++;
        }

        return $count;
    }
}
