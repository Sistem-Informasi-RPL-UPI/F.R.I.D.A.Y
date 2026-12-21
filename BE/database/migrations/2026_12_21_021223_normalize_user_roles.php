<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function (): void {
            foreach (['admin' => 'super_admin', 'pj_mata_kuliah' => 'student', 'organisasi' => 'organization'] as $old => $new) {
                DB::table('users')->where('role', $old)->update(['role' => $new]);
            }
        });

        DB::statement(<<<'SQL'
            ALTER TABLE users
                DROP CHECK users_role_check,
                ADD CONSTRAINT users_canonical_role_check
                CHECK (role IS NULL OR role IN ('student', 'organization', 'sarpras', 'arsip', 'super_admin'))
            SQL);
    }

    /**
     * Restore accepted values without changing accounts that already used canonical roles.
     */
    public function down(): void
    {
        DB::statement(<<<'SQL'
            ALTER TABLE users
                DROP CHECK users_canonical_role_check,
                ADD CONSTRAINT users_role_check
                CHECK (role IS NULL OR role IN ('student', 'organization', 'sarpras', 'arsip', 'super_admin', 'admin', 'pj_mata_kuliah', 'organisasi'))
            SQL);
    }
};
