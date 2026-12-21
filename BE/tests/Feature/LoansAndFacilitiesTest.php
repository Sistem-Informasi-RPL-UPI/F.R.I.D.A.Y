<?php

use App\Models\User;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Item;
use App\Modules\Facilities\Models\Room;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

it('allows admin to create facilities and prevents organization room loan overlap', function () {
    Storage::fake('local');

    $admin = User::factory()->admin()->create(['is_active' => true]);
    $organisasi = User::factory()->organisasi()->create(['is_active' => true]);

    $building = Building::query()->create(['code' => 'GD-A', 'name' => 'Gedung A', 'floor_count' => 3]);
    $room = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'A-101',
        'name' => 'Ruang 101',
        'capacity' => 40,
        'room_type' => 'kelas',
    ]);

    $bookingDate = now()->addDays(7)->toDateString();

    $this->actingAs($organisasi)
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $room->id,
            'event_name' => 'Rapat Himpunan',
            'pic_name' => 'Budi Santoso',
            'pic_phone' => '081234567890',
            'booking_date' => $bookingDate,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'awaiting_final_document');

    $this->actingAs($organisasi)
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $room->id,
            'event_name' => 'Bentrok',
            'pic_name' => 'Siti Aminah',
            'pic_phone' => '081234567891',
            'booking_date' => $bookingDate,
            'start_time' => '10:00',
            'end_time' => '12:00',
            'attendee_count' => 10,
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    $item = Item::query()->create([
        'code' => 'PRJ-01',
        'name' => 'Proyektor',
        'category' => 'Elektronik',
        'total_stock' => 5,
        'available_stock' => 5,
    ]);

    $loanId = $this->actingAs($organisasi)
        ->postJson('/api/v1/loans/items', [
            'item_id' => $item->id,
            'quantity' => 2,
            'purpose' => 'Seminar',
            'borrowed_at' => $bookingDate.' 08:00:00',
            'due_at' => $bookingDate.' 17:00:00',
        ])
        ->assertCreated()
        ->json('data.id');

    $akademik = User::factory()->akademik()->create();
    $this->actingAs($akademik)->getJson('/api/v1/auth/users')->assertOk();
    $this->getJson('/api/v1/facilities/items')->assertOk();
    $this->getJson('/api/v1/loans/items')->assertOk();
    $this->postJson('/api/v1/facilities/items')->assertForbidden();
    $this->patchJson("/api/v1/facilities/items/{$item->id}", ['name' => 'Test'])->assertForbidden();
    $this->deleteJson("/api/v1/facilities/items/{$item->id}")->assertForbidden();
    $this->postJson("/api/v1/loans/items/{$loanId}/review", ['decision' => 'approved'])->assertForbidden();
    $this->postJson("/api/v1/loans/items/{$loanId}/return")->assertForbidden();

    $this->actingAs($admin)
        ->postJson("/api/v1/loans/items/{$loanId}/review", ['decision' => 'approved'])
        ->assertOk();

    expect($item->fresh()->available_stock)->toBe(3);

    $this->actingAs($admin)
        ->postJson("/api/v1/loans/items/{$loanId}/return")
        ->assertOk();

    expect($item->fresh()->available_stock)->toBe(5);
});
