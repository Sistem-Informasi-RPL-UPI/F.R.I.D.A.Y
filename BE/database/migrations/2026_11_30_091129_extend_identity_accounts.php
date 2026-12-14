<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->timestamp('activated_at')->nullable();
            $table->string('role', 32)->nullable()->default(null)->change();
        });
        DB::table('users')->where('role', 'mahasiswa')->update(['role' => 'student']);
        // Legacy roles have no approved equivalent; require administrator review.
        DB::table('users')
            ->whereNotNull('role')
            ->whereNotIn('role', ['student', 'organization', 'sarpras', 'super_admin', 'admin', 'pj_mata_kuliah', 'organisasi'])
            ->update(['role' => 'student', 'is_active' => false]);
        DB::table('users')->update(['activated_at' => now()]);
        DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IS NULL OR role IN ('student', 'organization', 'sarpras', 'super_admin', 'admin', 'pj_mata_kuliah', 'organisasi'))");
        Schema::create('organizations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->restrictOnDelete();
            $table->string('code', 64)->unique();
            $table->string('name')->unique();
            $table->string('faculty')->nullable();
            $table->string('logo_url', 2048)->nullable();
            $table->string('contact_email')->nullable();
            $table->string('contact_phone', 24)->nullable();
            $table->timestamps();
        });
        Schema::create('university_domains', function (Blueprint $table): void {
            $table->id();
            $table->string('domain', 253)->unique();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
        Schema::create('audit_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->foreignId('subject_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('action', 64)->index();
            $table->json('changes');
            $table->timestamp('created_at')->useCurrent()->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::table('users')->whereIn('role', ['organization', 'sarpras'])->exists()) {
            throw new RuntimeException('Cannot roll back identity roles while organization or Sarpras accounts exist.');
        }
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('university_domains');
        Schema::dropIfExists('organizations');
        if (DB::getDriverName() !== 'sqlite') {
            $hasRoleCheck = DB::table('information_schema.table_constraints')
                ->where('constraint_schema', DB::getDatabaseName())
                ->where('table_name', 'users')
                ->where('constraint_name', 'users_role_check')
                ->exists();

            if ($hasRoleCheck) {
                $versionRow = DB::selectOne('SELECT VERSION() AS version');
                $isMariaDb = str_contains(strtolower((string) ($versionRow->version ?? '')), 'mariadb');
                DB::statement(
                    $isMariaDb
                        ? 'ALTER TABLE users DROP CONSTRAINT users_role_check'
                        : 'ALTER TABLE users DROP CHECK users_role_check'
                );
            }
        }
        DB::table('users')->where('role', 'super_admin')->update(['role' => 'admin']);
        DB::table('users')->where('role', 'student')->update(['role' => 'mahasiswa']);
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('activated_at'));
        Schema::table('users', fn (Blueprint $table) => $table->string('role', 32)->default('mahasiswa')->change());
    }
};
