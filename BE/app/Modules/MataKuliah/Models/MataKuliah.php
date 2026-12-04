<?php

namespace App\Modules\MataKuliah\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MataKuliah extends Model
{
    protected $table = 'mata_kuliah';

    protected $fillable = [
        'prodi',
        'kode',
        'nama',
        'sks',
        'semester',
        'kelas',
        'kode_dosen_1',
        'kode_dosen_2',
        'active_dosen_mode',
        'raw_dosen_1',
        'raw_dosen_2',
        'kebutuhan_ruang',
        'status_antrean',
        'source_file',
        'parked_reason',
    ];

    protected function casts(): array
    {
        return [
            'sks' => 'integer',
        ];
    }

    public function segments(): HasMany
    {
        return $this->hasMany(JadwalSegmen::class, 'mata_kuliah_id')->orderBy('segmen_ke');
    }

    /**
     * @return array<int, string>
     */
    public function getEffectiveDosenCodes(?string $overrideMode = null): array
    {
        $mode = $overrideMode ?? ($this->active_dosen_mode ?: 'both');
        if ($mode === 'dosen1') {
            return $this->kode_dosen_1 !== null && $this->kode_dosen_1 !== '' ? [$this->kode_dosen_1] : [];
        }
        if ($mode === 'dosen2') {
            if ($this->kode_dosen_2 !== null && $this->kode_dosen_2 !== '') {
                return [$this->kode_dosen_2];
            }

            return $this->kode_dosen_1 !== null && $this->kode_dosen_1 !== '' ? [$this->kode_dosen_1] : [];
        }

        return array_values(array_filter(
            [$this->kode_dosen_1, $this->kode_dosen_2],
            fn (?string $c): bool => $c !== null && $c !== ''
        ));
    }
}
