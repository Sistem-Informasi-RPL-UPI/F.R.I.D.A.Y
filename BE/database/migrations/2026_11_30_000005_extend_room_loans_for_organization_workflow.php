<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Module: Loans
 * Extends room_loans for the hybrid organization room booking workflow.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('room_loans', function (Blueprint $table): void {
            $table->string('approval_code', 32)->nullable()->unique()->after('id');
            $table->string('event_name', 180)->nullable()->after('room_id');
            $table->string('organization_name', 150)->nullable()->after('event_name');
            $table->string('pic_name', 120)->nullable()->after('organization_name');
            $table->string('pic_phone', 32)->nullable()->after('pic_name');
            $table->text('event_description')->nullable()->after('purpose');
            $table->date('booking_date')->nullable()->after('event_description');
            $table->time('start_time')->nullable()->after('booking_date');
            $table->time('end_time')->nullable()->after('start_time');
            $table->string('time_input_mode', 16)->default('slot')->after('end_time');
            $table->string('revision_stage', 24)->nullable()->after('status');
            $table->text('revision_note')->nullable()->after('revision_stage');
            $table->foreignId('verified_by')
                ->nullable()
                ->after('reviewed_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('verified_at')->nullable()->after('verified_by');
            $table->timestamp('sik_submitted_at')->nullable()->after('verified_at');
            $table->foreignId('sik_verified_by')
                ->nullable()
                ->after('sik_submitted_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('sik_verified_at')->nullable()->after('sik_verified_by');
            $table->timestamp('sik_deadline_at')->nullable()->after('sik_verified_at');
            $table->timestamp('expires_at')->nullable()->after('sik_deadline_at');
            $table->timestamp('midpoint_reminded_at')->nullable()->after('expires_at');

            $table->string('status', 32)->default('pending_verification')->change();

            $table->index(['room_id', 'booking_date', 'status'], 'room_loans_room_date_status_idx');
            $table->index(['status', 'expires_at'], 'room_loans_status_expires_idx');
        });

        DB::table('room_loans')
            ->where('status', 'pending')
            ->update(['status' => 'pending_verification']);

        DB::table('room_loans')
            ->whereNull('booking_date')
            ->orderBy('id')
            ->chunkById(100, function ($rows): void {
                foreach ($rows as $row) {
                    $start = $row->start_at !== null ? Carbon::parse((string) $row->start_at) : null;
                    $end = $row->end_at !== null ? Carbon::parse((string) $row->end_at) : null;

                    DB::table('room_loans')
                        ->where('id', $row->id)
                        ->update([
                            'event_name' => $row->event_name ?? $row->purpose,
                            'booking_date' => $start?->toDateString(),
                            'start_time' => $start?->format('H:i:s'),
                            'end_time' => $end?->format('H:i:s'),
                        ]);
                }
            });
    }

    public function down(): void
    {
        DB::table('room_loans')
            ->where('status', 'pending_verification')
            ->update(['status' => 'pending']);

        Schema::table('room_loans', function (Blueprint $table): void {
            $table->dropIndex('room_loans_room_date_status_idx');
            $table->dropIndex('room_loans_status_expires_idx');
            $table->dropUnique('room_loans_approval_code_unique');

            $table->dropConstrainedForeignId('verified_by');
            $table->dropConstrainedForeignId('sik_verified_by');

            $table->dropColumn([
                'approval_code',
                'event_name',
                'organization_name',
                'pic_name',
                'pic_phone',
                'event_description',
                'booking_date',
                'start_time',
                'end_time',
                'time_input_mode',
                'revision_stage',
                'revision_note',
                'verified_at',
                'sik_submitted_at',
                'sik_verified_at',
                'sik_deadline_at',
                'expires_at',
                'midpoint_reminded_at',
            ]);

            $table->string('status', 24)->default('pending')->change();
        });
    }
};
