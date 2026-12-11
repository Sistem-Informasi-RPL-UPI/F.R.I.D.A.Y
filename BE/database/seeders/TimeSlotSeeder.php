<?php

namespace Database\Seeders;

use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use Illuminate\Database\Seeder;

class TimeSlotSeeder extends Seeder
{
    public function run(): void
    {
        TimeSlotCalculator::syncTimeSlots();
    }
}
