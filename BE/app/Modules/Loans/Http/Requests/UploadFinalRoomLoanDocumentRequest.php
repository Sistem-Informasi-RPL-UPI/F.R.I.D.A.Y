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
            'final_file' => RoomLoanDocumentService::fileValidationRules(required: true),
        ];
    }
}
