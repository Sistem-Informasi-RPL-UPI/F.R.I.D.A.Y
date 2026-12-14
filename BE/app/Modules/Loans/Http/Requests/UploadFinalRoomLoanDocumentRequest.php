<?php

namespace App\Modules\Loans\Http\Requests;

use App\Modules\Loans\Services\RoomLoanDocumentService;
use Illuminate\Foundation\Http\FormRequest;

class UploadFinalRoomLoanDocumentRequest extends FormRequest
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
            'final_file' => [
                'required_without:final_files',
                ...RoomLoanDocumentService::fileRulesOnly(),
            ],
            'final_files' => ['required_without:final_file', 'array', 'min:1', 'max:10'],
            'final_files.*' => RoomLoanDocumentService::fileRulesOnly(),
        ];
    }
}
