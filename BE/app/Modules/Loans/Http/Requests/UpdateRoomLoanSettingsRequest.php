<?php

namespace App\Modules\Loans\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateRoomLoanSettingsRequest extends FormRequest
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
            'admin_review_deadline_business_days' => ['required', 'integer', 'min:1', 'max:30'],
            'revision_deadline_business_days' => ['required', 'integer', 'min:1', 'max:30'],
            'sik_upload_deadline_business_days' => ['required', 'integer', 'min:1', 'max:60'],
        ];
    }
}
