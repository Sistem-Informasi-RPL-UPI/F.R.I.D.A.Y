<?php

namespace App\Modules\ScheduleChanges\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReviewScheduleChangeRequest extends FormRequest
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
            'decision' => ['required', 'string', 'in:approved,rejected'],
            'rejection_reason' => ['required_if:decision,rejected', 'nullable', 'string', 'max:1000'],
        ];
    }
}
