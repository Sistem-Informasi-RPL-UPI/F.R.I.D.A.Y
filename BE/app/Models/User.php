<?php

namespace App\Models;

use App\Modules\Identity\Models\Organization;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'password', 'role', 'nim_nip', 'phone', 'is_active', 'activated_at'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    public function isAdmin(): bool
    {
        return in_array($this->role, ['super_admin', 'admin'], true);
    }

    public function canManageLoans(): bool
    {
        return in_array($this->role, ['super_admin', 'sarpras', 'admin'], true);
    }

    public function organization(): HasOne
    {
        return $this->hasOne(Organization::class);
    }

    public function canUseAccount(): bool
    {
        return $this->is_active
            && $this->activated_at !== null
            && (! in_array($this->role, ['student', 'mahasiswa'], true) || $this->hasVerifiedEmail());
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'activated_at' => 'datetime',
        ];
    }
}
