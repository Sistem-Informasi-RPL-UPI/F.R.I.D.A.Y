<?php

namespace App\Modules\Penjadwalan\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class SyncJadwalRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'courses' => ['present', 'array'],
            'dosen' => ['nullable', 'array'],
            'pengaturanWaktu' => ['nullable', 'array'],
            'lastAudit' => ['nullable', 'array'],
        ];
    }
}
