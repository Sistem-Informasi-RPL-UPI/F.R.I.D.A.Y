<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class DevelopmentSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('DevelopmentSeeder requires local or testing.');
        }

        DB::transaction(function (): void {
            $this->call([
                DatabaseSeeder::class,
                AdminUserSeeder::class,
                UserSeeder::class,
                LoanInventorySeeder::class,
            ]);
        });
    }
}
