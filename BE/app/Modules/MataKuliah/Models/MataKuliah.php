<?php

namespace App\Modules\MataKuliah\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MataKuliah extends Model
{
    public const PJMK_TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public const PJMK_TOKEN_LENGTH = 8;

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
        'pjmk_token',
        'parked_reason',
    ];

    protected static function booted(): void
    {
        static::creating(function (MataKuliah $mk): void {
            if (! is_string($mk->pjmk_token) || trim($mk->pjmk_token) === '') {
                $mk->pjmk_token = self::generateUniquePjmkToken();
            }
        });
    }

    public static function generateUniquePjmkToken(): string
    {
        $maxIndex = strlen(self::PJMK_TOKEN_ALPHABET) - 1;
        do {
            $token = '';
            for ($i = 0; $i < self::PJMK_TOKEN_LENGTH; $i++) {
                $token .= self::PJMK_TOKEN_ALPHABET[random_int(0, $maxIndex)];
            }
        } while (self::query()->where('pjmk_token', $token)->exists());

        return $token;
    }

    public static function normalizeCandidatePjmkToken(?string $raw): ?string
    {
        if (! is_string($raw)) {
            return null;
        }

        $token = mb_strtoupper(trim($raw));
        if (preg_match('/^[A-HJ-NP-Z2-9]{8}$/', $token) !== 1) {
            return null;
        }

        if (self::query()->where('pjmk_token', $token)->exists()) {
            return null;
        }

        return $token;
    }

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
