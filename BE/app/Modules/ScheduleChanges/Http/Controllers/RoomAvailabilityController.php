<?php

namespace App\Modules\ScheduleChanges\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Facilities\Models\Room;
use App\Modules\Identity\Enums\UserRole;
use App\Modules\ScheduleChanges\Services\RoomAvailabilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RoomAvailabilityController extends Controller
{
    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
    ) {}

    public function show(Request $request, Room $room): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d', 'required_without:day_of_week'],
            'day_of_week' => ['nullable', 'integer', 'min:1', 'max:6', 'required_without:date'],
        ]);

        $includeOrgLoans = $request->user()?->role !== UserRole::PjMataKuliah->value;

        if (! empty($validated['date'])) {
            $data = $this->availabilityService->getRoomScheduleForDate(
                room: $room,
                date: (string) $validated['date'],
                includeOrganizationLoans: $includeOrgLoans,
            );
        } else {
            $data = $this->availabilityService->getRoomScheduleForDayOfWeek(
                room: $room,
                dayOfWeek: (int) $validated['day_of_week'],
                includeOrganizationLoans: $includeOrgLoans,
            );
        }

        return response()->json(['data' => $data]);
    }

    public function mySchedules(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->availabilityService->getMyEffectiveSchedules($request->user()),
        ]);
    }
}
