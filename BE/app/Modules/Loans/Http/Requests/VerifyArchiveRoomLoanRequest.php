<?php

namespace App\Modules\Loans\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class VerifyArchiveRoomLoanRequest extends FormRequest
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
            'decision' => ['required', 'string', 'in:approve,needs_revision'],
            'revision_note' => ['nullable', 'string', 'max:1000', 'required_if:decision,needs_revision'],
        ];
    }
}
