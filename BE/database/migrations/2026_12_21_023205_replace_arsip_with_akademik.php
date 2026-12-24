<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $this->replaceRole('arsip', 'akademik', 'Petugas Bagian Arsip', 'Petugas Akademik');
    }

    public function down(): void
    {
        $this->replaceRole('akademik', 'arsip', 'Petugas Akademik', 'Petugas Bagian Arsip');
    }

    private function replaceRole(string $from, string $to, string $oldName, string $newName): void
    {
        $oldEmail = $from.'@upi.edu';
        $newEmail = $to.'@upi.edu';
        if (DB::table('users')->whereNull('deleted_at')->where('role', $from)->where('email', $oldEmail)->exists()
            && DB::table('users')->whereNull('deleted_at')->where('email', $newEmail)->exists()) {
            throw new RuntimeException("Akun {$newEmail} sudah ada.");
        }

        $transition = DB::table('information_schema.TABLE_CONSTRAINTS')
            ->where('TABLE_SCHEMA', DB::connection()->getDatabaseName())
            ->where('TABLE_NAME', 'users')
            ->where('CONSTRAINT_NAME', 'users_role_transition_check')->exists();

        $dropKeyword = $this->dropCheckKeyword();

        if (! $transition) {
            DB::statement(<<<SQL
                ALTER TABLE users {$dropKeyword} users_canonical_role_check,
                ADD CONSTRAINT users_role_transition_check CHECK (
                    role IS NULL OR role IN ('student', 'organization', 'sarpras', 'super_admin', 'arsip', 'akademik')
                )
                SQL);
        }

        DB::transaction(function () use ($from, $to, $oldEmail, $newEmail, $oldName, $newName): void {
            $ids = DB::table('users')->where('role', $from)->lockForUpdate()->pluck('id');
            DB::table('sessions')->whereIn('user_id', $ids)->delete();
            $seed = DB::table('users')->where('role', $from)->where('email', $oldEmail)->whereNull('deleted_at')->first();
            if ($seed) {
                DB::table('password_reset_tokens')->whereIn('email', [$oldEmail, $newEmail])->delete();
                DB::table('users')->where('id', $seed->id)->update([
                    'email' => $newEmail,
                    'name' => $seed->name === $oldName ? $newName : $seed->name,
                ]);
            }
            DB::table('users')->whereIn('id', $ids)->update(['role' => $to, 'remember_token' => null]);
        });

        DB::statement("ALTER TABLE users {$dropKeyword} users_role_transition_check,
            ADD CONSTRAINT users_canonical_role_check CHECK (
                role IS NULL OR role IN ('student', 'organization', 'sarpras', 'super_admin', '{$to}')
            )");
    }

    private function dropCheckKeyword(): string
    {
        $version = (string) (DB::selectOne('SELECT VERSION() AS version')->version ?? '');

        return str_contains(strtolower($version), 'mariadb')
            ? 'DROP CONSTRAINT'
            : 'DROP CHECK';
    }
};
