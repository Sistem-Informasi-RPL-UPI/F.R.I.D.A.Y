<?php

namespace App\Modules\Loans\Console\Commands;

use App\Modules\Loans\Services\RoomLoanDeadlineService;
use Illuminate\Console\Command;

class ProcessRoomLoanDeadlinesCommand extends Command
{
    protected $signature = 'room-loans:process-deadlines';

    protected $description = 'Send midpoint reminders to admins, expire overdue organization room loans, and complete finished bookings.';

    public function handle(RoomLoanDeadlineService $deadlineService): int
    {
        $result = $deadlineService->processDeadlines();

        $this->info("Processed room loans: {$result['reminded']} reminded, {$result['expired']} expired, {$result['completed']} completed.");

        return self::SUCCESS;
    }
}
