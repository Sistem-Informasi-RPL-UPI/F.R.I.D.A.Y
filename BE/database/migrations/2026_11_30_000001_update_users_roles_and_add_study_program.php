<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Module: Identity
 * Migrates user roles from mahasiswa to pj_mata_kuliah/organisasi without a default role,
 * and adds study_program_id for PJ Mata Kuliah academic identity.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('role', 32)->nullable()->default(null)->change();
            $table->foreignId('study_program_id')
                ->nullable()
                ->after('nim_nip')
                ->constrained('study_programs')
                ->nullOnDelete();
        });

        DB::table('users')
            ->where('role', 'mahasiswa')
            ->update(['role' => 'pj_mata_kuliah']);
    }

    public function down(): void
    {
        DB::table('users')
            ->whereNull('role')
            ->orWhere('role', 'pj_mata_kuliah')
            ->update(['role' => 'mahasiswa']);

        Schema::table('users', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('study_program_id');
            $table->string('role', 32)->nullable(false)->default('mahasiswa')->change();
        });
    }
};
