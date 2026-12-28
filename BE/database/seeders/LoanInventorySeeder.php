<?php

namespace Database\Seeders;

use App\Modules\Facilities\Models\Item;
use Illuminate\Database\Seeder;
use RuntimeException;

class LoanInventorySeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('LoanInventorySeeder requires local or testing.');
        }

        $inventory = [
            'AV-TRM-012' => [
                'name' => 'Terminal Listrik',
                'category' => 'Kelistrikan',
                'description' => 'Terminal listrik 4 lubang untuk perlengkapan kegiatan.',
                'total_stock' => 6,
            ],
            'SND-01' => [
                'name' => 'Speaker Portable',
                'category' => 'Audio',
                'description' => 'Speaker aktif portabel dengan tripod.',
                'total_stock' => 3,
            ],
            'INV-HDMI-01' => [
                'name' => 'Kabel HDMI',
                'category' => 'Aksesoris',
                'description' => 'Kabel HDMI 5 meter untuk menghubungkan laptop ke proyektor atau layar.',
                'total_stock' => 8,
            ],
            'PRJ-01' => [
                'name' => 'Proyektor Epson LCD',
                'category' => 'Elektronik',
                'description' => 'Proyektor portabel HDMI/VGA lengkap dengan kabel.',
                'total_stock' => 4,
            ],
        ];

        foreach ($inventory as $code => $item) {
            Item::query()->firstOrCreate(['code' => $code], [
                ...$item,
                'available_stock' => $item['total_stock'],
                'condition' => 'baik',
                'is_active' => true,
            ]);
        }
    }
}
