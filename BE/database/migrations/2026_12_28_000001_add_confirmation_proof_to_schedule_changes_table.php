<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('schedule_changes', function (Blueprint $table): void {
            $table->string('confirmation_proof_path', 500)->nullable()->after('notes');
            $table->string('confirmation_proof_name', 255)->nullable()->after('confirmation_proof_path');
            $table->text('confirmation_proof_note')->nullable()->after('confirmation_proof_name');
        });
    }

    public function down(): void
    {
        Schema::table('schedule_changes', function (Blueprint $table): void {
            $table->dropColumn([
                'confirmation_proof_path',
                'confirmation_proof_name',
                'confirmation_proof_note',
            ]);
        });
    }
};
