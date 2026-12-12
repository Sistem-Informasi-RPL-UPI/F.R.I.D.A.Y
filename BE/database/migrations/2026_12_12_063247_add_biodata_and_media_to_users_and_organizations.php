<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('avatar_path', 255)->nullable()->after('phone');
            $table->string('gender', 16)->nullable()->after('avatar_path');
            $table->date('birth_date')->nullable()->after('gender');
            $table->text('address')->nullable()->after('birth_date');
        });

        Schema::table('organizations', function (Blueprint $table): void {
            $table->string('logo_path', 255)->nullable()->after('logo_url');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('organizations', function (Blueprint $table): void {
            $table->dropColumn('logo_path');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['avatar_path', 'gender', 'birth_date', 'address']);
        });
    }
};
