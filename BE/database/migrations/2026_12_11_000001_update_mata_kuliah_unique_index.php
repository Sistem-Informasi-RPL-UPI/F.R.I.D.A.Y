<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mata_kuliah', function (Blueprint $table): void {
            $table->dropUnique('mk_prodi_kode_sem_kelas_unique');
            $table->unique(['prodi', 'kode', 'nama', 'semester', 'kelas'], 'mk_prodi_kode_nama_sem_kelas_unique');
        });
    }

    public function down(): void
    {
        Schema::table('mata_kuliah', function (Blueprint $table): void {
            $table->dropUnique('mk_prodi_kode_nama_sem_kelas_unique');
            $table->unique(['prodi', 'kode', 'semester', 'kelas'], 'mk_prodi_kode_sem_kelas_unique');
        });
    }
};
