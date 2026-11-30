<?php

namespace App\Modules\ScheduleChanges\Console\Commands;

use App\Modules\ScheduleChanges\Services\ScheduleChangeDeadlineService;
use Illuminate\Console\Command;

class ProcessScheduleChangeDeadlinesCommand extends Command
{
    protected $signature = 'schedule-changes:process-deadlines';

    protected $description = 'Send midpoint reminders to admins and expire overdue schedule change requests.';

    public function handle(ScheduleChangeDeadlineService $deadlineService): int
    {
        $result = $deadlineService->processDeadlines();

        $this->info("Processed schedule changes: {$result['reminded']} reminded, {$result['expired']} expired.");

        return self::SUCCESS;
    }
}
