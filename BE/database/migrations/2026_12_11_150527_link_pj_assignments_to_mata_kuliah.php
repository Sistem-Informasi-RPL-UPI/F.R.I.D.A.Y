<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('pj_assignments', function (Blueprint $table) {
            $table->unsignedBigInteger('schedule_requirement_id')->nullable()->change();
            $table->foreignId('mata_kuliah_id')->nullable()->constrained('mata_kuliah')->cascadeOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::table('pj_assignments')->whereNull('schedule_requirement_id')->exists()) {
            throw new RuntimeException('Token-based PJ assignments must be preserved before rolling back.');
        }

        Schema::table('pj_assignments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('mata_kuliah_id');
            $table->unsignedBigInteger('schedule_requirement_id')->nullable(false)->change();
        });
    }
};
