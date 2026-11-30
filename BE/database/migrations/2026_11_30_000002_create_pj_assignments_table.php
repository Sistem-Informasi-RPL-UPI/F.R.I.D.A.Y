<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module: ScheduleChanges
 * Tracks PJ Mata Kuliah claims and admin approval for schedule_requirements.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pj_assignments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('schedule_requirement_id')->constrained('schedule_requirements')->cascadeOnDelete();
            $table->string('status', 24)->default('pending')->index();
            $table->text('notes')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['schedule_requirement_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pj_assignments');
    }
};
