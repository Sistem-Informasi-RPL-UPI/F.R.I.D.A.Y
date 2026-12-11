<?php

namespace App\Modules\Loans\Http\Requests;

use App\Modules\Loans\Services\RoomLoanDocumentService;
use Illuminate\Foundation\Http\FormRequest;

class SubmitSikRoomLoanRequest extends FormRequest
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
            'sik_file' => RoomLoanDocumentService::fileValidationRules(required: true),
            'supporting_files' => ['nullable', 'array', 'max:5'],
            'supporting_files.*' => RoomLoanDocumentService::fileRulesOnly(),
        ];
    }
}
