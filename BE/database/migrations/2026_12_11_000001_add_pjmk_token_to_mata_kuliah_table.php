<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    private const TOKEN_LENGTH = 8;

    public function up(): void
    {
        Schema::table('mata_kuliah', function (Blueprint $table): void {
            $table->string('pjmk_token', 16)->nullable()->unique()->after('source_file');
        });

        $used = DB::table('mata_kuliah')
            ->whereNotNull('pjmk_token')
            ->pluck('pjmk_token')
            ->mapWithKeys(fn ($t): array => [(string) $t => true])
            ->all();

        $rows = DB::table('mata_kuliah')
            ->where(function ($query): void {
                $query->whereNull('pjmk_token')->orWhere('pjmk_token', '');
            })
            ->orderBy('id')
            ->get(['id']);

        $maxIndex = strlen(self::ALPHABET) - 1;
        foreach ($rows as $row) {
            do {
                $token = '';
                for ($i = 0; $i < self::TOKEN_LENGTH; $i++) {
                    $token .= self::ALPHABET[random_int(0, $maxIndex)];
                }
            } while (isset($used[$token]));

            $used[$token] = true;

            DB::table('mata_kuliah')
                ->where('id', $row->id)
                ->update(['pjmk_token' => $token]);
        }
    }

    public function down(): void
    {
        Schema::table('mata_kuliah', function (Blueprint $table): void {
            $table->dropUnique(['pjmk_token']);
            $table->dropColumn('pjmk_token');
        });
    }
};
