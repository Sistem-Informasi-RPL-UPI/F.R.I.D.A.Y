<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('room_loan_dates', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('room_loan_id')->constrained()->cascadeOnDelete();
            $table->date('booking_date')->index();
            $table->unique(['room_loan_id', 'booking_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('room_loan_dates');
    }
};
