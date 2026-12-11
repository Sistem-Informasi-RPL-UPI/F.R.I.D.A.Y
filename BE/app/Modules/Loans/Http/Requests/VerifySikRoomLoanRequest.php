<?php

namespace App\Modules\Loans\Http\Requests;

use App\Modules\Loans\Services\RoomLoanDocumentService;
use Illuminate\Foundation\Http\FormRequest;

class VerifySikRoomLoanRequest extends FormRequest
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
            'final_file' => RoomLoanDocumentService::fileValidationRules(required: false),
            'revision_note' => ['required_if:decision,needs_revision', 'nullable', 'string', 'max:2000'],
            'rejection_reason' => ['required_if:decision,reject', 'nullable', 'string', 'max:2000'],
        ];
    }
}
