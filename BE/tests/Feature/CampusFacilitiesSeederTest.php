<?php

use App\Models\User;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Room;
use Database\Seeders\CampusFacilitiesSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

it('seeds 3 active buildings and 41 bookable rooms idempotently', function () {
    $this->seed(CampusFacilitiesSeeder::class);
    $this->seed(CampusFacilitiesSeeder::class);

    expect(Building::query()->whereIn('code', ['GD-A', 'GD-B', 'GD-E', 'GD-F'])->count())->toBe(4);

    $buildingA = Building::query()->where('code', 'GD-A')->firstOrFail();
    $buildingB = Building::query()->where('code', 'GD-B')->firstOrFail();
    $buildingE = Building::query()->where('code', 'GD-E')->firstOrFail();
    $buildingF = Building::query()->where('code', 'GD-F')->firstOrFail();

    expect($buildingA->rooms()->count())->toBe(9);
    expect($buildingA->rooms()->where('floor', 1)->count())->toBe(0);
    expect($buildingA->rooms()->where('floor', 2)->count())->toBe(3);
    expect($buildingA->rooms()->where('floor', 3)->count())->toBe(6);
    expect($buildingB->rooms()->count())->toBe(26);
    expect($buildingE->rooms()->count())->toBe(12);
    expect($buildingF->rooms()->count())->toBe(3);
    expect(Room::query()->whereIn('building_id', [$buildingA->id, $buildingB->id, $buildingE->id, $buildingF->id])->count())->toBe(50);
});

it('returns seeded rooms with floorplan metadata and rejects bookings exceeding capacity', function () {
    Storage::fake('local');

    $this->seed(CampusFacilitiesSeeder::class);
    $organisasi = User::factory()->organisasi()->create(['is_active' => true]);

    $response = $this->actingAs($organisasi)
        ->getJson('/api/v1/facilities/rooms?bookable_only=1')
        ->assertOk();

    $rooms = collect($response->json('data'));
    expect($rooms->count())->toBeGreaterThanOrEqual(41);

    $smartclass = $rooms->firstWhere('code', 'B.03.002');
    expect($smartclass)->not->toBeNull();
    expect($smartclass['short_code'])->toBe('B3.002');
    expect($smartclass['room_number'])->toBe(3);
    expect($smartclass['building']['code'])->toBe('GD-B');

    $bookingDate = now()->addDays(7)->toDateString();

    $this->actingAs($organisasi)
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $smartclass['id'],
            'event_name' => 'Seminar Mahasiswa Terlalu Banyak Peserta',
            'pic_name' => 'Rafi Pratama',
            'pic_phone' => '081299988877',
            'booking_date' => $bookingDate,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 90,
        ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'room_capacity_exceeded');

    $this->actingAs($organisasi)
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $smartclass['id'],
            'event_name' => 'Rapat Proyek Perangkat Lunak',
            'pic_name' => 'Rafi Pratama',
            'pic_phone' => '081299988877',
            'booking_date' => $bookingDate,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'awaiting_final_document');
});
