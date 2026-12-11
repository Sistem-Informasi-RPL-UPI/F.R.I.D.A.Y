<?php

namespace App\Modules\ScheduleChanges\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePjAssignmentRequest extends FormRequest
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
            'schedule_requirement_id' => ['required', 'integer', 'exists:schedule_requirements,id'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
