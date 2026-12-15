<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('schedule_changes', function (Blueprint $table): void {
            $table->boolean('skip_break')->default(false)->after('time_input_mode');
        });
    }

    public function down(): void
    {
        Schema::table('schedule_changes', function (Blueprint $table): void {
            $table->dropColumn('skip_break');
        });
    }
};
