<?php

use App\Models\User;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Item;
use App\Modules\Facilities\Models\Room;
use Database\Seeders\AdminUserSeeder;
use Database\Seeders\DevelopmentSeeder;
use Database\Seeders\LoanInventorySeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

it('keeps demo inventory opt-in and leaves existing accounts untouched', function (): void {
    $this->artisan('db:seed --class=DevelopmentSeeder --no-interaction')->assertSuccessful();
    $admin = User::where('email', 'admin@upi.edu')->firstOrFail();
    $student = User::where('email', 'mahasiswa@upi.edu')->firstOrFail();
    $admin->forceFill(['is_active' => false])->save();
    $student->forceFill(['name' => 'Nama revisi'])->save();
    $this->seed(DevelopmentSeeder::class);

    expect($admin->refresh()->is_active)->toBeFalse()
        ->and($student->refresh()->name)->toBe('Nama revisi')
        ->and(Item::where('code', 'AV-TRM-012')->count())->toBe(1);
});

it('seeds only reference data in production and preserves administrator edits', function (): void {
    $users = User::count();
    $items = Item::count();
    app()['env'] = 'production';
    try {
        $this->artisan('db:seed --force --no-interaction')->assertSuccessful();
        $program = StudyProgram::where('code', 'RPL')->firstOrFail();
        $building = Building::where('code', 'GD-B')->firstOrFail();
        $room = Room::where('code', 'B.03.002')->firstOrFail();
        $slot = TimeSlot::firstOrFail();
        $program->update(['name' => 'Prodi revisi']);
        $building->update(['name' => 'Gedung revisi']);
        $room->update(['capacity' => 17, 'is_active' => false]);
        $slot->update(['is_active' => false]);
        $this->artisan('db:seed --force --no-interaction')->assertSuccessful();

        expect(StudyProgram::whereIn('code', ['RPL', 'PGSD', 'PGPAUD', 'TEKKOM', 'PMM'])->count())->toBe(5)
            ->and($program->refresh()->name)->toBe('Prodi revisi')
            ->and($building->refresh()->name)->toBe('Gedung revisi')
            ->and($room->refresh()->capacity)->toBe(17)
            ->and($room->is_active)->toBeFalse()
            ->and($slot->refresh()->is_active)->toBeFalse()
            ->and(User::count())->toBe($users)
            ->and(Item::count())->toBe($items);
    } finally {
        app()['env'] = 'testing';
    }
});

it('blocks all demo seeders outside local and testing', function (string $environment): void {
    app()['env'] = $environment;
    try {
        foreach ([DevelopmentSeeder::class, AdminUserSeeder::class, UserSeeder::class, LoanInventorySeeder::class] as $seeder) {
            expect(fn () => (new $seeder)->run())->toThrow(RuntimeException::class, 'requires local or testing');
        }
    } finally {
        app()['env'] = 'testing';
    }
})->with(['production', 'staging']);
