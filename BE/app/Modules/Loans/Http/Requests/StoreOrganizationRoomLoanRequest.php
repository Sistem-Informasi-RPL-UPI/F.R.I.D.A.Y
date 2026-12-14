<?php

namespace App\Modules\Loans\Http\Requests;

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
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
            'room_ids' => ['nullable', 'array', 'min:1', 'max:20'],
            'room_ids.*' => ['integer', 'distinct', 'exists:rooms,id'],
            'event_name' => ['required', 'string', 'max:180'],
            'organization_name' => ['nullable', 'string', 'max:150'],
            'pic_name' => ['nullable', 'string', 'max:120'],
            'pic_phone' => ['nullable', 'string', 'max:32'],
            'event_description' => ['nullable', 'string', 'max:2000'],
            'booking_date' => ['required_without:booking_dates', 'date_format:Y-m-d'],
            'booking_dates' => ['sometimes', 'array', 'list', 'min:1', 'max:30', 'prohibits:time_slot_ids'],
            'booking_dates.*' => ['required', 'date_format:Y-m-d', 'distinct'],
            'date_schedules' => ['sometimes', 'array', 'min:1', 'max:30'],
            'date_schedules.*.booking_date' => ['required_with:date_schedules', 'date_format:Y-m-d', 'distinct'],
            'date_schedules.*.start_time' => ['required_with:date_schedules', 'date_format:H:i'],
            'date_schedules.*.end_time' => ['required_with:date_schedules', 'date_format:H:i', 'after:date_schedules.*.start_time'],
            'time_input_mode' => ['sometimes', 'string', 'in:slot,manual'],
            'time_slot_ids' => ['nullable', 'array', 'min:1'],
            'time_slot_ids.*' => ['integer', 'exists:time_slots,id'],
            'start_time' => ['required_without:time_slot_ids', 'nullable', 'date_format:H:i'],
            'end_time' => ['required_without:time_slot_ids', 'nullable', 'date_format:H:i', 'after:start_time'],
            'attendee_count' => ['required_with:room_id,room_ids', 'nullable', 'integer', 'min:1', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['nullable', 'array'],
            'items.*.item_id' => ['required_with:items', 'integer', 'exists:items,id'],
            'items.*.quantity' => ['required_with:items', 'integer', 'min:1', 'max:1000'],
        ];
    }
}
