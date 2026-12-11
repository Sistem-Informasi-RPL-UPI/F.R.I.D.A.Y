<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Module: ScheduleChanges
 * Stores configurable system settings such as admin approval deadline business days.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('system_settings', function (Blueprint $table): void {
            $table->id();
            $table->string('key', 64)->unique();
            $table->string('value', 255);
            $table->text('description')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        $now = now();
        DB::table('system_settings')->updateOrInsert(
            ['key' => 'approval_deadline_business_days'],
            [
                'value' => '3',
                'description' => 'Batas waktu respons admin (dalam hari kerja Senin-Jumat) untuk pengajuan perubahan jadwal dan gabung kelas.',
                'created_at' => $now,
                'updated_at' => $now,
            ],
        );
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');
    }
};
