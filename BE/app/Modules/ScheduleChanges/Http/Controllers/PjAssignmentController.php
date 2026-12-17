<?php

namespace App\Modules\ScheduleChanges\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\ScheduleChanges\Exceptions\ScheduleChangeDomainException;
use App\Modules\ScheduleChanges\Http\Requests\ReviewPjAssignmentRequest;
use App\Modules\ScheduleChanges\Http\Requests\StorePjAssignmentRequest;
use App\Modules\ScheduleChanges\Http\Resources\PjAssignmentResource;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Services\PjAssignmentService;
use App\Modules\ScheduleChanges\Services\RoomAvailabilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class PjAssignmentController extends Controller
{
    public function __construct(
        private readonly PjAssignmentService $service,
        private readonly RoomAvailabilityService $availabilityService,
    ) {}

    public function requirements(): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listClaimableRequirements(),
        ]);
    }

    public function claimToken(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'regex:/^[A-HJ-NP-Z2-9]{8}$/i'],
        ], [
            'token.required' => 'Masukkan token mata kuliah.',
            'token.regex' => 'Token mata kuliah harus terdiri dari 8 karakter yang valid.',
        ]);
        $assignment = $this->service->claimWithToken($request->user(), strtoupper($data['token']));

        return (new PjAssignmentResource($assignment))->response();
    }

    public function claimedCourseSchedule(Request $request): JsonResponse
    {
        Ruangan::ensureSeeded();

        try {
            $effectiveSchedules = $this->availabilityService->getMyEffectiveSchedules($request->user());
        } catch (ScheduleChangeDomainException) {
            $effectiveSchedules = [];
        }

        if ($effectiveSchedules !== []) {
            $total = count($effectiveSchedules);
            $segments = array_values(array_map(function (array $item, int $idx) use ($total): array {
                $slot = is_array($item['effective_slot'] ?? null) ? $item['effective_slot'] : [];
                $room = is_array($slot['room'] ?? null) ? $slot['room'] : null;
                $courseInfo = is_array($item['course'] ?? null) ? $item['course'] : null;
                $classInfo = is_array($item['student_class'] ?? null) ? $item['student_class'] : null;
                $startTime = (string) ($slot['start_time'] ?? '07:00');
                $endTime = (string) ($slot['end_time'] ?? '08:40');
                $roomKode = is_array($room)
                    ? (string) ($room['short_code'] ?? $room['code'] ?? '-')
                    : '-';
                $roomLabel = is_array($room)
                    ? (string) ($room['name'] ?? 'Ruang Kelas')
                    : 'Ruang Kelas';
                $gedung = is_array($room)
                    ? (string) (
                        $room['building_name']
                        ?? (is_array($room['building'] ?? null) ? ($room['building']['name'] ?? $room['building']['code'] ?? null) : null)
                        ?? $room['building_code']
                        ?? ''
                    )
                    : '';

                return [
                    'id' => (int) ($item['schedule_entry_id'] ?? ($idx + 1)),
                    'scheduleEntryId' => isset($item['schedule_entry_id']) ? (int) $item['schedule_entry_id'] : null,
                    'mataKuliahId' => isset($item['mata_kuliah_id']) ? (int) $item['mata_kuliah_id'] : null,
                    'courseCode' => is_array($courseInfo) ? ($courseInfo['code'] ?? null) : null,
                    'courseName' => is_array($courseInfo) ? ($courseInfo['name'] ?? null) : null,
                    'className' => is_array($classInfo) ? ($classInfo['name'] ?? null) : null,
                    'segmenKe' => $idx + 1,
                    'badgeLabel' => $total > 1 ? sprintf('(%d/%d)', $idx + 1, $total) : null,
                    'day' => mb_strtoupper((string) ($slot['day_name'] ?? 'SENIN')),
                    'room' => is_array($room) ? (int) ($room['id'] ?? 0) : 0,
                    'roomKode' => $roomKode,
                    'roomLabel' => $roomLabel,
                    'gedung' => $gedung,
                    'pos' => 1,
                    'len' => (int) ($slot['duration_slots'] ?? 1),
                    'includeBreak' => false,
                    'startTime' => $startTime,
                    'endTime' => $endTime,
                    'timeDisplay' => "{$startTime} - {$endTime}",
                ];
            }, $effectiveSchedules, array_keys($effectiveSchedules)));

            return response()->json(['data' => $segments]);
        }

        $assignments = $request->user()->approvedPjAssignments()
            ->with('mataKuliah.segments')->get();
        if ($assignments->isEmpty()) {
            return response()->json(['data' => []]);
        }

        $roomIds = $assignments
            ->flatMap(fn (PjAssignment $a) => $a->mataKuliah?->segments?->pluck('ruangan_id') ?? collect())
            ->unique()
            ->values()
            ->all();

        Ruangan::ensureSeeded();
        $rooms = $roomIds !== [] ? Ruangan::query()->whereKey($roomIds)->get()->keyBy('id') : collect();
        $settings = PengaturanWaktu::current();
        $allSegments = [];

        foreach ($assignments as $assignment) {
            $course = $assignment->mataKuliah;
            if ($course === null || $course->segments->isEmpty()) {
                continue;
            }
            $formatted = TimeSlotCalculator::formatCourse($course, collect(), $rooms, $settings);
            foreach ($formatted['segments'] as $seg) {
                $seg['mataKuliahId'] = $course->id;
                $seg['courseCode'] = $course->kode;
                $seg['courseName'] = $course->nama;
                $seg['className'] = $course->kelas;
                $allSegments[] = $seg;
            }
        }

        return response()->json(['data' => $allSegments]);
    }

    public function current(Request $request): PjAssignmentResource|JsonResponse
    {
        $assignment = PjAssignment::query()
            ->with([
                'mataKuliah',
                'user.studyProgram',
                'reviewer:id,name',
                'scheduleRequirement.academicPeriod',
                'scheduleRequirement.course.studyProgram',
                'scheduleRequirement.lecturer',
                'scheduleRequirement.studentClass',
            ])
            ->where('user_id', $request->user()->id)
            ->latest('id')
            ->first();

        if ($assignment === null) {
            return response()->json(['data' => null]);
        }

        return new PjAssignmentResource($assignment);
    }

    public function store(StorePjAssignmentRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $assignment = $this->service->claim(
            user: $request->user(),
            scheduleRequirementId: (int) $validated['schedule_requirement_id'],
            notes: $validated['notes'] ?? null,
        );

        return (new PjAssignmentResource($assignment))
            ->response()
            ->setStatusCode(201);
    }

    public function releaseOwn(Request $request, PjAssignment $pjAssignment): Response
    {
        abort_unless((int) $pjAssignment->user_id === (int) $request->user()->id, 404);

        return $this->release($pjAssignment);
    }

    public function release(PjAssignment $pjAssignment): Response
    {
        $this->service->release($pjAssignment);

        return response()->noContent();
    }

    public function adminIndex(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'status' => ['nullable', 'string', 'in:pending,approved,rejected'],
        ]);

        $query = PjAssignment::query()
            ->with([
                'mataKuliah',
                'user.studyProgram',
                'reviewer:id,name',
                'scheduleRequirement.academicPeriod',
                'scheduleRequirement.course.studyProgram',
                'scheduleRequirement.lecturer',
                'scheduleRequirement.studentClass',
            ]);

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        $assignments = $query
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->latest('id')
            ->get();

        return PjAssignmentResource::collection($assignments);
    }

    public function review(ReviewPjAssignmentRequest $request, PjAssignment $pjAssignment): PjAssignmentResource
    {
        $validated = $request->validated();

        $updated = $this->service->review(
            admin: $request->user(),
            assignment: $pjAssignment,
            decision: $validated['decision'],
            rejectionReason: $validated['rejection_reason'] ?? null,
        );

        return new PjAssignmentResource($updated);
    }
}
