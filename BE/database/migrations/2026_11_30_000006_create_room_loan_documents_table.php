<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module: Loans
 * Stores private document metadata for organization room loans.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('room_loan_documents', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('room_loan_id')->constrained('room_loans')->cascadeOnDelete();
            $table->string('document_type', 32)->index();
            $table->unsignedSmallInteger('version')->default(1);
            $table->boolean('is_current')->default(true);
            $table->string('disk', 32)->default('local');
            $table->string('storage_path', 500);
            $table->string('original_filename', 255);
            $table->string('mime_type', 100);
            $table->unsignedBigInteger('size_bytes');
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['room_loan_id', 'document_type', 'is_current'], 'room_loan_docs_lookup_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('room_loan_documents');
    }
};
