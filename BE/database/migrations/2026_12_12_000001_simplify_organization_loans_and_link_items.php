<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Module: Loans
 * Simplifies organization room/item loan workflow and links item loans to a unified submission.
 */
return new class extends Migration
{
    public function up(): void
    {
        $hasRoomFk = DB::table('information_schema.table_constraints')
            ->where('constraint_schema', DB::getDatabaseName())
            ->where('table_name', 'room_loans')
            ->where('constraint_name', 'room_loans_room_id_foreign')
            ->exists();

        if ($hasRoomFk) {
            Schema::table('room_loans', function (Blueprint $table): void {
                $table->dropForeign(['room_id']);
            });
        }

        Schema::table('room_loans', function (Blueprint $table): void {
            $table->unsignedBigInteger('room_id')->nullable()->change();
            $table->unsignedSmallInteger('attendee_count')->nullable()->default(null)->change();
            $table->string('status', 40)->default('awaiting_final_document')->change();

            $table->timestamp('final_document_submitted_at')->nullable()->after('sik_submitted_at');
            $table->foreignId('archived_by')
                ->nullable()
                ->after('final_document_submitted_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('archived_at')->nullable()->after('archived_by');
            $table->timestamp('items_returned_at')->nullable()->after('archived_at');

            $table->foreign('room_id')->references('id')->on('rooms')->nullOnDelete();
        });

        DB::table('room_loans')
            ->whereIn('status', ['pending', 'pending_verification', 'awaiting_sik'])
            ->update(['status' => 'awaiting_final_document']);

        DB::table('room_loans')
            ->where('status', 'verifying_sik')
            ->update(['status' => 'pending_archive_verification']);

        DB::table('room_loans')
            ->where('status', 'approved')
            ->update([
                'status' => 'completed',
                'archived_at' => DB::raw('COALESCE(sik_verified_at, reviewed_at, updated_at)'),
            ]);

        DB::table('room_loans')
            ->where('status', 'rejected')
            ->update(['status' => 'cancelled']);

        Schema::table('item_loans', function (Blueprint $table): void {
            $table->foreignId('room_loan_id')
                ->nullable()
                ->after('user_id')
                ->constrained('room_loans')
                ->cascadeOnDelete();
            $table->boolean('is_returned_checked')->default(false)->after('returned_at');
            $table->timestamp('returned_checked_at')->nullable()->after('is_returned_checked');
            $table->foreignId('returned_checked_by')
                ->nullable()
                ->after('returned_checked_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->string('return_condition_note', 255)->nullable()->after('returned_checked_by');

            $table->index(['item_id', 'borrowed_at', 'due_at', 'status'], 'item_loans_item_window_status_idx');
        });

        $this->dropUsersRoleCheckIfExists();

        DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IS NULL OR role IN ('student', 'organization', 'sarpras', 'arsip', 'super_admin', 'admin', 'pj_mata_kuliah', 'organisasi'))");
    }

    public function down(): void
    {
        $this->dropUsersRoleCheckIfExists();

        DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IS NULL OR role IN ('student', 'organization', 'sarpras', 'super_admin', 'admin', 'pj_mata_kuliah', 'organisasi'))");
        Schema::table('item_loans', function (Blueprint $table): void {
            $table->dropIndex('item_loans_item_window_status_idx');
            $table->dropConstrainedForeignId('returned_checked_by');
            $table->dropConstrainedForeignId('room_loan_id');
            $table->dropColumn([
                'is_returned_checked',
                'returned_checked_at',
                'return_condition_note',
            ]);
        });

        DB::table('room_loans')
            ->where('status', 'awaiting_final_document')
            ->update(['status' => 'pending_verification']);

        DB::table('room_loans')
            ->where('status', 'pending_archive_verification')
            ->update(['status' => 'verifying_sik']);

        DB::table('room_loans')
            ->where('status', 'awaiting_item_return')
            ->update(['status' => 'approved']);

        $hasRoomFk = DB::table('information_schema.table_constraints')
            ->where('constraint_schema', DB::getDatabaseName())
            ->where('table_name', 'room_loans')
            ->where('constraint_name', 'room_loans_room_id_foreign')
            ->exists();

        Schema::table('room_loans', function (Blueprint $table) use ($hasRoomFk): void {
            if ($hasRoomFk) {
                $table->dropForeign(['room_id']);
            }
            $table->dropConstrainedForeignId('archived_by');
            $table->dropColumn([
                'final_document_submitted_at',
                'archived_at',
                'items_returned_at',
            ]);
            $table->string('status', 32)->default('pending_verification')->change();
        });
    }

    private function dropUsersRoleCheckIfExists(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        $hasRoleCheck = DB::table('information_schema.table_constraints')
            ->where('constraint_schema', DB::getDatabaseName())
            ->where('table_name', 'users')
            ->where('constraint_name', 'users_role_check')
            ->exists();

        if (! $hasRoleCheck) {
            return;
        }

        $versionRow = DB::selectOne('SELECT VERSION() AS version');
        $isMariaDb = str_contains(strtolower((string) ($versionRow->version ?? '')), 'mariadb');

        DB::statement(
            $isMariaDb
                ? 'ALTER TABLE users DROP CONSTRAINT users_role_check'
                : 'ALTER TABLE users DROP CHECK users_role_check'
        );
    }
};
