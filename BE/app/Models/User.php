<?php

namespace App\Models;

use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Identity\Enums\UserRole;
use App\Modules\Identity\Models\Organization;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'password', 'role', 'nim_nip', 'study_program_id', 'semester', 'phone', 'avatar_path', 'gender', 'birth_date', 'address', 'is_active', 'activated_at', 'profile_completed_at'])]
#[Hidden(['password', 'remember_token', 'undeleted'])]
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, SoftDeletes;

    public function isAdmin(): bool
    {
        return in_array($this->role, ['super_admin', UserRole::Admin->value], true);
    }

    public function canManageLoans(): bool
    {
        return in_array($this->role, ['super_admin', 'sarpras', UserRole::Admin->value], true);
    }

    public function isArsip(): bool
    {
        return $this->role === UserRole::Arsip->value;
    }

    public function canVerifyArchive(): bool
    {
        return $this->isAdmin() || $this->isArsip();
    }

    public function canViewAllLoans(): bool
    {
        return $this->canManageLoans() || $this->isArsip();
    }

    public function isPjMataKuliah(): bool
    {
        return $this->role === UserRole::PjMataKuliah->value;
    }

    public function isOrganisasi(): bool
    {
        return in_array($this->role, [UserRole::Organisasi->value, 'organization'], true);
    }

    public function hasRole(string ...$roles): bool
    {
        if ($this->role === null) {
            return false;
        }

        if (in_array($this->role, $roles, true)) {
            return true;
        }

        $aliases = [
            'admin' => ['super_admin'],
            'super_admin' => ['admin'],
            'organization' => ['organisasi'],
            'organisasi' => ['organization'],
            'student' => ['pj_mata_kuliah'],
            'pj_mata_kuliah' => ['student'],
        ];

        foreach ($aliases[$this->role] ?? [] as $alias) {
            if (in_array($alias, $roles, true)) {
                return true;
            }
        }

        return false;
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

    public function studyProgram(): BelongsTo
    {
        return $this->belongsTo(StudyProgram::class);
    }

    public function pjAssignments(): HasMany
    {
        return $this->hasMany(PjAssignment::class);
    }

    public function activePjAssignment(): HasOne
    {
        return $this->hasOne(PjAssignment::class)
            ->whereIn('status', [PjAssignment::STATUS_PENDING, PjAssignment::STATUS_APPROVED])
            ->latestOfMany();
    }

    public function approvedPjAssignment(): HasOne
    {
        return $this->hasOne(PjAssignment::class)
            ->where('status', PjAssignment::STATUS_APPROVED)
            ->latestOfMany();
    }

    public function approvedPjAssignments(): HasMany
    {
        return $this->hasMany(PjAssignment::class)
            ->where('status', PjAssignment::STATUS_APPROVED)
            ->orderBy('id');
    }

    public function hasApprovedPjAssignment(): bool
    {
        return $this->approvedPjAssignments()->exists();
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
            'semester' => 'integer',
            'is_active' => 'boolean',
            'activated_at' => 'datetime',
            'profile_completed_at' => 'datetime',
            'birth_date' => 'date',
        ];
    }
}
