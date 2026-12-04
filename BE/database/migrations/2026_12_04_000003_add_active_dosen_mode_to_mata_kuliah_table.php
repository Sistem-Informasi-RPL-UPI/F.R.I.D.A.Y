<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mata_kuliah', function (Blueprint $table): void {
            $table->string('active_dosen_mode', 16)->default('both')->after('kode_dosen_2');
        });
    }

    public function down(): void
    {
        Schema::table('mata_kuliah', function (Blueprint $table): void {
            $table->dropColumn('active_dosen_mode');
        });
    }
};
