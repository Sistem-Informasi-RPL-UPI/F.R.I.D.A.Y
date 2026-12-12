<?php

namespace App\Modules\Loans\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ConfirmItemsReturnRequest extends FormRequest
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
            'items' => ['required', 'array', 'min:1'],
            'items.*.item_loan_id' => ['required', 'integer'],
            'items.*.is_returned_checked' => ['required', 'boolean'],
            'items.*.return_condition_note' => ['nullable', 'string', 'max:255'],
        ];
    }
}
