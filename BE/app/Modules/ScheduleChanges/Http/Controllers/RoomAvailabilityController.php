<?php

namespace App\Modules\ScheduleChanges\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Facilities\Models\Room;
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

        if (! empty($validated['date'])) {
            $data = $this->availabilityService->getRoomScheduleForDate($room, (string) $validated['date']);
        } else {
            $data = $this->availabilityService->getRoomScheduleForDayOfWeek($room, (int) $validated['day_of_week']);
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
