<?php

namespace App\Modules\Identity\Models;

use Database\Factories\Modules\Identity\Models\UniversityDomainFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class UniversityDomain extends Model
{
    /** @use HasFactory<UniversityDomainFactory> */
    use HasFactory;

    protected $fillable = ['domain', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public static function allows(string $email): bool
    {
        $domain = strtolower(substr(strrchr($email, '@') ?: '', 1));
        if ($domain === '') {
            return false;
        }
        $record = static::query()->where('domain', $domain)->first();
        $envDomains = array_map('strtolower', config('identity.university_domains', []));

        return $record ? $record->is_active : in_array($domain, $envDomains, true);
    }
}
