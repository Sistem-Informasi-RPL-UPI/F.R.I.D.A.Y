<?php

namespace App\Modules\Loans\Http\Requests;

use App\Modules\Loans\Services\RoomLoanDocumentService;
use Illuminate\Foundation\Http\FormRequest;

class VerifyInitialRoomLoanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'decision' => ['required', 'string', 'in:approve,needs_revision,reject'],
            'surat_pengantar_file' => [
                'required_if:decision,approve',
                'nullable',
                ...RoomLoanDocumentService::fileRulesOnly(),
            ],
            'revision_note' => ['required_if:decision,needs_revision', 'nullable', 'string', 'max:2000'],
            'rejection_reason' => ['required_if:decision,reject', 'nullable', 'string', 'max:2000'],
        ];
    }
}
