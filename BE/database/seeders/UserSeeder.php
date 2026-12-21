<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Identity\Models\AuditLog;
use App\Modules\Identity\Models\UniversityDomain;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class UserSeeder extends Seeder
{
    /**
     * Seed default local development accounts for non-admin roles.
     */
    public function run(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('UserSeeder cannot be run in production.');
        }

        foreach (['upi.edu', 'student.upi.edu'] as $domain) {
            UniversityDomain::query()->firstOrCreate(
                ['domain' => $domain],
                ['is_active' => true],
            );
        }

        $defaultPassword = (string) env('SEED_USER_PASSWORD', 'password123');

        $accounts = [
            [
                'name' => 'Staf Sarpras FRIDAY',
                'email' => 'sarpras@upi.edu',
                'role' => 'sarpras',
                'nim_nip' => '198501012015041001',
                'phone' => '081200000002',
            ],
            [
                'name' => 'Petugas Akademik',
                'email' => 'akademik@upi.edu',
                'role' => 'akademik',
                'nim_nip' => '198804122018032001',
                'phone' => '081200000005',
            ],
            [
                'name' => 'Alya Rahmadani',
                'email' => 'mahasiswa@upi.edu',
                'role' => 'student',
                'nim_nip' => '2201024',
                'phone' => '081200000003',
            ],
            [
                'name' => 'Pengurus HIMA RPL',
                'email' => 'ormawa@upi.edu',
                'role' => 'organization',
                'nim_nip' => null,
                'phone' => '081200000004',
                'organization' => [
                    'code' => 'HIMARPL',
                    'name' => 'HIMA RPL',
                    'faculty' => 'Kampus Cibiru',
                    'contact_email' => 'ormawa@upi.edu',
                    'contact_phone' => '081200000004',
                ],
            ],
        ];

        foreach ($accounts as $account) {
            $email = strtolower(trim($account['email']));
            $user = User::query()->firstOrNew(['email' => $email]);
            $isNew = ! $user->exists;

            $attributes = [
                'name' => $account['name'],
                'email' => $email,
                'role' => $account['role'],
                'nim_nip' => $account['nim_nip'],
                'phone' => $account['phone'],
                'is_active' => true,
                'email_verified_at' => $user->email_verified_at ?? now(),
                'activated_at' => $user->activated_at ?? now(),
            ];

            if ($isNew) {
                $attributes['password'] = Hash::make($defaultPassword);
            }

            $user->forceFill($attributes)->save();

            if (isset($account['organization'])) {
                $user->organization()->updateOrCreate([], $account['organization']);
            }

            if ($isNew) {
                AuditLog::query()->create([
                    'actor_id' => null,
                    'subject_id' => $user->id,
                    'action' => 'account.seeded',
                    'changes' => ['role' => $account['role']],
                ]);
            }
        }
    }
}
