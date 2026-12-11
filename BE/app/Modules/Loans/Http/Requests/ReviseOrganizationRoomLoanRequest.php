<?php

namespace App\Modules\Loans\Http\Requests;

use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Services\RoomLoanDocumentService;
use Illuminate\Foundation\Http\FormRequest;

class ReviseOrganizationRoomLoanRequest extends FormRequest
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
        $loan = $this->route('roomLoan');
        $isSikStage = $loan instanceof RoomLoan && $loan->revision_stage === RoomLoan::REVISION_STAGE_SIK;

        return [
            'event_name' => ['sometimes', 'required', 'string', 'max:180'],
            'pic_name' => ['sometimes', 'required', 'string', 'max:120'],
            'pic_phone' => ['sometimes', 'required', 'string', 'max:32'],
            'event_description' => ['nullable', 'string', 'max:2000'],
            'attendee_count' => ['sometimes', 'required', 'integer', 'min:1', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'spm_file' => RoomLoanDocumentService::fileValidationRules(required: ! $isSikStage),
            'sik_file' => RoomLoanDocumentService::fileValidationRules(required: $isSikStage),
            'supporting_files' => ['nullable', 'array', 'max:5'],
            'supporting_files.*' => RoomLoanDocumentService::fileRulesOnly(),
        ];
    }
}
