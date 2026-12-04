<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pengaturan_waktu', function (Blueprint $table): void {
            $table->string('istirahat_mulai', 8)->nullable()->default('12:00')->after('istirahat');
            $table->string('istirahat_selesai', 8)->nullable()->default('13:00')->after('istirahat_mulai');
            $table->string('istirahat_mulai_jumat', 8)->nullable()->default('12:00')->after('mulai_pagi_jumat');
        });
    }

    public function down(): void
    {
        Schema::table('pengaturan_waktu', function (Blueprint $table): void {
            $table->dropColumn([
                'istirahat_mulai',
                'istirahat_selesai',
                'istirahat_mulai_jumat',
            ]);
        });
    }
};
