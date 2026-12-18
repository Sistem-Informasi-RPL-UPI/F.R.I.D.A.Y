<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement(<<<'SQL'
            ALTER TABLE users
                ADD COLUMN undeleted TINYINT GENERATED ALWAYS AS (
                    CASE WHEN deleted_at IS NULL THEN 1 ELSE NULL END
                ) STORED,
                ADD UNIQUE INDEX users_email_undeleted_unique (email, undeleted),
                ADD UNIQUE INDEX users_nim_nip_undeleted_unique (nim_nip, undeleted),
                DROP INDEX users_email_unique,
                DROP INDEX users_nim_nip_unique
            SQL);
    }

    public function down(): void
    {
        DB::statement(<<<'SQL'
            ALTER TABLE users
                ADD UNIQUE INDEX users_email_unique (email),
                ADD UNIQUE INDEX users_nim_nip_unique (nim_nip),
                DROP INDEX users_email_undeleted_unique,
                DROP INDEX users_nim_nip_undeleted_unique,
                DROP COLUMN undeleted
            SQL);
    }
};
