<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('jadwal_segmen', function (Blueprint $table): void {
            $table->boolean('include_break')->default(false)->after('panjang');
        });
    }

    public function down(): void
    {
        Schema::table('jadwal_segmen', function (Blueprint $table): void {
            $table->dropColumn('include_break');
        });
    }
};
