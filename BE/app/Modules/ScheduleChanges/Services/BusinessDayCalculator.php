<?php

namespace App\Modules\ScheduleChanges\Services;

use Carbon\Carbon;
use Carbon\CarbonInterface;

class BusinessDayCalculator
{
    /**
     * Add business days (Monday-Friday, skipping Saturday and Sunday) while preserving time of day.
     */
    public function addBusinessDays(CarbonInterface $from, int $businessDays): Carbon
    {
        $current = Carbon::instance($from);
        $remaining = max(0, $businessDays);

        while ($remaining > 0) {
            $current->addDay();
            if ($current->dayOfWeekIso <= 5) {
                $remaining--;
            }
        }

        return $current;
    }

    /**
     * Compute the exact midpoint timestamp between start and end.
     */
    public function midpoint(CarbonInterface $start, CarbonInterface $end): Carbon
    {
        $startCopy = Carbon::instance($start);
        $endCopy = Carbon::instance($end);
        $diffSeconds = max(0, (int) floor($startCopy->diffInSeconds($endCopy, false) / 2));

        return $startCopy->addSeconds($diffSeconds);
    }
}
