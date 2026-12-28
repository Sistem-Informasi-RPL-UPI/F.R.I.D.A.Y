<?php

namespace Database\Seeders;

use App\Modules\Academic\Models\StudyProgram;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            CampusFacilitiesSeeder::class,
            TimeSlotSeeder::class,
            AdminUserSeeder::class,
            UserSeeder::class,
        ]);

        if (app()->isLocal()) {
            $this->call(LoanInventorySeeder::class);
        }

        $studyPrograms = [
            [
                'code' => 'RPL',
                'name' => 'Rekayasa Perangkat Lunak',
                'degree' => 'S1',
                'color_hex' => '#1D4ED8',
            ],
            [
                'code' => 'PGSD',
                'name' => 'Pendidikan Guru Sekolah Dasar',
                'degree' => 'S1',
                'color_hex' => '#15803D',
            ],
            [
                'code' => 'PGPAUD',
                'name' => 'Pendidikan Guru Pendidikan Anak Usia Dini',
                'degree' => 'S1',
                'color_hex' => '#A16207',
            ],
            [
                'code' => 'TEKKOM',
                'name' => 'Teknik Komputer',
                'degree' => 'S1',
                'color_hex' => '#C2410C',
            ],
            [
                'code' => 'PMM',
                'name' => 'Pendidikan Multimedia',
                'degree' => 'S1',
                'color_hex' => '#BE185D',
            ],
        ];

        foreach ($studyPrograms as $program) {
            StudyProgram::query()->updateOrCreate(
                ['code' => $program['code']],
                [
                    'name' => $program['name'],
                    'degree' => $program['degree'],
                    'color_hex' => $program['color_hex'],
                ],
            );
        }
    }
}
