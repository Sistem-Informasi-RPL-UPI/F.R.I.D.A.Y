<?php

namespace App\Modules\ScheduleChanges\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreScheduleChangeRequest extends FormRequest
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
            'schedule_entry_id' => ['required', 'integer', 'exists:schedule_entries,id'],
            'change_type' => ['required', 'string', 'in:temporary,permanent'],
            'target_room_id' => ['required', 'integer', 'exists:rooms,id'],
            'target_date' => ['required_if:change_type,temporary', 'nullable', 'date_format:Y-m-d'],
            'target_day_of_week' => ['required_if:change_type,permanent', 'nullable', 'integer', 'min:1', 'max:6'],
            'time_input_mode' => ['sometimes', 'string', 'in:slot,manual'],
            'time_slot_ids' => ['nullable', 'array', 'min:1'],
            'time_slot_ids.*' => ['integer', 'exists:time_slots,id'],
            'target_start_time' => ['required_without:time_slot_ids', 'nullable', 'date_format:H:i'],
            'target_end_time' => ['required_without:time_slot_ids', 'nullable', 'date_format:H:i', 'after:target_start_time'],
            'reason' => ['required', 'string', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'confirmation_proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'confirmation_proof_note' => ['nullable', 'string', 'max:500'],
            'request_merge' => ['sometimes', 'boolean'],
            'skip_break' => ['sometimes', 'boolean'],
            'replace_existing_temporary' => ['sometimes', 'boolean'],
        ];
    }
}
