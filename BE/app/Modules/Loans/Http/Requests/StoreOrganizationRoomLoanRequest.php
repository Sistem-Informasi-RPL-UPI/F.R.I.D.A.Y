<?php

namespace App\Modules\Loans\Http\Requests;

use App\Modules\Loans\Services\RoomLoanDocumentService;
use Illuminate\Foundation\Http\FormRequest;

class StoreOrganizationRoomLoanRequest extends FormRequest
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
            'room_id' => ['required_without:room_ids', 'nullable', 'integer', 'exists:rooms,id'],
            'room_ids' => ['required_without:room_id', 'nullable', 'array', 'min:1', 'max:20'],
            'room_ids.*' => ['integer', 'distinct', 'exists:rooms,id'],
            'event_name' => ['required', 'string', 'max:180'],
            'organization_name' => ['nullable', 'string', 'max:150'],
            'pic_name' => ['required', 'string', 'max:120'],
            'pic_phone' => ['required', 'string', 'max:32'],
            'event_description' => ['nullable', 'string', 'max:2000'],
            'booking_date' => ['required', 'date_format:Y-m-d'],
            'time_input_mode' => ['sometimes', 'string', 'in:slot,manual'],
            'time_slot_ids' => ['nullable', 'array', 'min:1'],
            'time_slot_ids.*' => ['integer', 'exists:time_slots,id'],
            'start_time' => ['required_without:time_slot_ids', 'nullable', 'date_format:H:i'],
            'end_time' => ['required_without:time_slot_ids', 'nullable', 'date_format:H:i', 'after:start_time'],
            'attendee_count' => ['required', 'integer', 'min:1', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'spm_file' => RoomLoanDocumentService::fileValidationRules(required: true),
        ];
    }
}
