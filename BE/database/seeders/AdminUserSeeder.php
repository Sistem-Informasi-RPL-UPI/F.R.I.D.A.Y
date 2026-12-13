<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Identity\Models\AuditLog;
use App\Modules\Identity\Models\UniversityDomain;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class AdminUserSeeder extends Seeder
{
    /**
     * Seed the default local super_admin account and university email domain allowlist.
     */
    public function run(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('AdminUserSeeder cannot be run in production. Use php artisan app:bootstrap-admin instead.');
        }

        $name = (string) env('SEED_ADMIN_NAME', 'Admin Utama FRIDAY');
        $email = strtolower(trim((string) env('SEED_ADMIN_EMAIL', 'admin@upi.edu')));
        $password = (string) env('SEED_ADMIN_PASSWORD', 'password123');

        $user = User::query()->firstOrNew(['email' => $email]);
        $isNew = ! $user->exists;

        $attributes = [
            'name' => $name,
            'email' => $email,
            'role' => 'super_admin',
            'is_active' => true,
            'email_verified_at' => $user->email_verified_at ?? now(),
            'activated_at' => $user->activated_at ?? now(),
        ];

        if ($isNew) {
            $attributes['password'] = Hash::make($password);
        }

        $user->forceFill($attributes)->save();

        if ($isNew) {
            AuditLog::query()->create([
                'actor_id' => null,
                'subject_id' => $user->id,
                'action' => 'account.seeded',
                'changes' => ['role' => 'super_admin'],
            ]);
        }

        foreach (['upi.edu', 'student.upi.edu'] as $domain) {
            UniversityDomain::query()->firstOrCreate(
                ['domain' => $domain],
                ['is_active' => true],
            );
        }
    }
}
