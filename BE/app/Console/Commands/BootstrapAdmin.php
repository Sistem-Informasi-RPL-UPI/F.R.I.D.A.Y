<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Modules\Identity\Models\AuditLog;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

#[Signature('app:bootstrap-admin')]
#[Description('Create the initial Admin Utama from an interactive, one-time console bootstrap.')]
class BootstrapAdmin extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        if (! config('identity.bootstrap_enabled')) {
            $this->error('Bootstrap Admin dinonaktifkan. Aktifkan IDENTITY_BOOTSTRAP_ENABLED hanya untuk proses bootstrap yang diawasi.');

            return self::FAILURE;
        }
        if (User::query()->where('role', 'super_admin')->exists()) {
            $this->error('Admin Utama sudah tersedia; bootstrap hanya dapat dijalankan satu kali.');

            return self::FAILURE;
        }

        $name = (string) $this->ask('Nama Admin Utama');
        $email = strtolower((string) $this->ask('Email Admin Utama'));
        $password = (string) $this->secret('Password awal');
        $confirmation = (string) $this->secret('Konfirmasi password');
        $validator = Validator::make([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'password_confirmation' => $confirmation,
        ], [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);
        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $lock = DB::selectOne("SELECT GET_LOCK('friday_identity_bootstrap_admin', 10) AS acquired");
        if ((int) ($lock?->acquired ?? 0) !== 1) {
            $this->error('Bootstrap terkunci oleh proses lain. Coba kembali setelah proses tersebut selesai.');

            return self::FAILURE;
        }
        try {
            DB::transaction(function () use ($name, $email, $password): void {
                if (User::query()->where('role', 'super_admin')->exists()) {
                    throw new \RuntimeException('Admin Utama sudah tersedia; bootstrap hanya dapat dijalankan satu kali.');
                }
                $user = new User;
                $user->forceFill([
                    'name' => $name,
                    'email' => $email,
                    'password' => Hash::make($password),
                    'role' => 'super_admin',
                    'is_active' => true,
                    'email_verified_at' => now(),
                    'activated_at' => now(),
                ])->save();
                AuditLog::query()->create([
                    'actor_id' => null,
                    'subject_id' => $user->id,
                    'action' => 'account.bootstrapped',
                    'changes' => ['role' => 'super_admin'],
                ]);
            });
        } finally {
            DB::select("SELECT RELEASE_LOCK('friday_identity_bootstrap_admin')");
        }

        $this->info('Admin Utama berhasil dibuat. Matikan kembali IDENTITY_BOOTSTRAP_ENABLED.');

        return self::SUCCESS;
    }
}
