<?php

namespace App\Modules\Dosen\Models;

use Illuminate\Database\Eloquent\Model;

class KetersediaanDosen extends Model
{
    protected $table = 'ketersediaan_dosen';

    public const DEFAULT_DAYS = ['SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT'];

    public const DEFAULT_START_TIME = '07:00';

    public const DEFAULT_END_TIME = '18:00';

    protected $fillable = [
        'kode_dosen',
        'hari',
        'start_time',
        'end_time',
        'jam_per_hari',
        'is_custom',
    ];

    protected function casts(): array
    {
        return [
            'hari' => 'array',
            'jam_per_hari' => 'array',
            'is_custom' => 'boolean',
        ];
    }

    /**
     * @return array{startTime: string, endTime: string}
     */
    public function getDayWindow(string $day): array
    {
        $dayUpper = mb_strtoupper(trim($day));
        $perDay = is_array($this->jam_per_hari) ? ($this->jam_per_hari[$dayUpper] ?? null) : null;

        return [
            'startTime' => is_array($perDay) && ! empty($perDay['startTime'])
                ? (string) $perDay['startTime']
                : ($this->start_time ?: self::DEFAULT_START_TIME),
            'endTime' => is_array($perDay) && ! empty($perDay['endTime'])
                ? (string) $perDay['endTime']
                : ($this->end_time ?: self::DEFAULT_END_TIME),
        ];
    }
}
