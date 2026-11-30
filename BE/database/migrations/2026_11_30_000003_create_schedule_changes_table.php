<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module: ScheduleChanges
 * Stores temporary and permanent room/time change requests and class merge metadata
 * without mutating the original generated schedule_entries.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('schedule_changes', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('schedule_entry_id')->constrained('schedule_entries')->cascadeOnDelete();
            $table->foreignId('schedule_requirement_id')->constrained('schedule_requirements')->cascadeOnDelete();
            $table->foreignId('requested_by')->constrained('users')->cascadeOnDelete();
            $table->string('change_type', 24);
            $table->foreignId('target_room_id')->constrained('rooms')->cascadeOnDelete();
            $table->date('target_date')->nullable();
            $table->unsignedTinyInteger('target_day_of_week');
            $table->time('target_start_time');
            $table->time('target_end_time');
            $table->string('time_input_mode', 16)->default('slot');
            $table->text('reason');
            $table->text('notes')->nullable();
            $table->string('status', 24)->default('pending')->index();
            $table->boolean('is_merge_request')->default(false);
            $table->foreignId('merge_target_entry_id')->nullable()->constrained('schedule_entries')->nullOnDelete();
            $table->unsignedBigInteger('merge_target_change_id')->nullable();
            $table->foreignId('host_pj_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('host_pj_status', 24)->default('not_required');
            $table->timestamp('host_pj_responded_at')->nullable();
            $table->text('host_pj_rejection_reason')->nullable();
            $table->date('effective_from')->nullable();
            $table->date('effective_until')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('midpoint_reminded_at')->nullable();
            $table->timestamps();

            $table->index(['target_room_id', 'target_date', 'status']);
            $table->index(['target_room_id', 'target_day_of_week', 'status']);
            $table->index(['schedule_entry_id', 'change_type', 'status']);
            $table->index(['status', 'expires_at']);
        });

        Schema::table('schedule_changes', function (Blueprint $table): void {
            $table->foreign('merge_target_change_id')
                ->references('id')
                ->on('schedule_changes')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('schedule_changes');
    }
};
