<?php

namespace Database\Seeders;

use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use Illuminate\Database\Seeder;

class TimeSlotSeeder extends Seeder
{
    public function run(): void
    {
        if (! TimeSlot::query()->exists()) {
            TimeSlotCalculator::syncTimeSlots();
        }
    }
}
