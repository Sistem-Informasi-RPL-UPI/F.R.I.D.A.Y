<?php

namespace App\Modules\ScheduleChanges\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateScheduleChangeSettingsRequest extends FormRequest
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
            'approval_deadline_business_days' => ['required', 'integer', 'min:1', 'max:30'],
        ];
    }
}
