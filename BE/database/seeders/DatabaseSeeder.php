<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Identity\Enums\UserRole;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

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

        $rpl = StudyProgram::query()->updateOrCreate(
            ['code' => 'RPL'],
            [
                'name' => 'Rekayasa Perangkat Lunak',
                'degree' => 'S1',
                'color_hex' => '#0101B7',
            ],
        );

        User::query()->updateOrCreate(
            ['email' => 'admin@friday.upi.edu'],
            [
                'name' => 'Admin Akademik',
                'password' => Hash::make('password'),
                'role' => UserRole::Admin->value,
                'nim_nip' => 'ADM001',
                'study_program_id' => null,
                'is_active' => true,
                'email_verified_at' => now(),
                'activated_at' => now(),
            ],
        );

        User::query()->updateOrCreate(
            ['email' => 'pj.rpl@friday.upi.edu'],
            [
                'name' => 'Alya Rahmadani',
                'password' => Hash::make('password'),
                'role' => UserRole::PjMataKuliah->value,
                'nim_nip' => '2201099',
                'study_program_id' => $rpl->id,
                'semester' => 5,
                'is_active' => true,
                'email_verified_at' => now(),
                'activated_at' => now(),
            ],
        );

        User::query()->updateOrCreate(
            ['email' => 'org.hima@friday.upi.edu'],
            [
                'name' => 'Himpunan Mahasiswa RPL',
                'password' => Hash::make('password'),
                'role' => UserRole::Organisasi->value,
                'nim_nip' => 'ORG001',
                'study_program_id' => null,
                'is_active' => true,
                'email_verified_at' => now(),
                'activated_at' => now(),
            ],
        );
    }
}
