<?php

namespace App\Modules\Identity\Enums;

enum UserRole: string
{
    case SuperAdmin = 'super_admin';
    case Student = 'student';
    case Organization = 'organization';
    case Sarpras = 'sarpras';
    case Akademik = 'akademik';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
