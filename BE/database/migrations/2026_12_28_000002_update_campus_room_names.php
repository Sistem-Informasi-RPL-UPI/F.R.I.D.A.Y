<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const ROOM_NAMES = [
        'B.02.002' => ['Ruang Perkuliahan (Labkom Bahasa)', 'Labkom Bahasa'],
        'B.02.005' => ['Ruang Laboratorium (Lab RPL)', 'Lab RPL'],
        'B.03.000' => ['Ruang Laboratorium (Lab TEKKOM)', 'Lab TEKKOM'],
        'B.03.002' => ['Ruang Perkuliahan (Smartclass)', 'Smartclass'],
        'B.03.005' => ['Ruang Media Digital (Audio Visual)', 'Audio Visual'],
        'B.03.006' => ['Ruang Perkuliahan (Labkom Pendidikan)', 'Labkom Pendidikan'],
    ];

    public function up(): void
    {
        $this->updateNames(0, 1);
    }

    public function down(): void
    {
        $this->updateNames(1, 0);
    }

    private function updateNames(int $from, int $to): void
    {
        DB::transaction(function () use ($from, $to): void {
            foreach (self::ROOM_NAMES as $code => $names) {
                DB::table('ruangan')
                    ->where('kode', $code)
                    ->where('label', $names[$from])
                    ->update(['label' => $names[$to]]);

                DB::table('rooms')
                    ->where('code', $code)
                    ->where('name', $names[$from])
                    ->update(['name' => $names[$to]]);
            }
        });
    }
};
