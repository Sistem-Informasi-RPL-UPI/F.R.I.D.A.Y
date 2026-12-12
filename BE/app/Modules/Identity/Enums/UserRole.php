<?php

namespace App\Modules\Identity\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case PjMataKuliah = 'pj_mata_kuliah';
    case Organisasi = 'organisasi';
    case Arsip = 'arsip';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
