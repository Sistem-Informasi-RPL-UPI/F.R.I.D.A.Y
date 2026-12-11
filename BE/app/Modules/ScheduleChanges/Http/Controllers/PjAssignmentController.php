<?php

namespace App\Modules\ScheduleChanges\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\ScheduleChanges\Http\Requests\ReviewPjAssignmentRequest;
use App\Modules\ScheduleChanges\Http\Requests\StorePjAssignmentRequest;
use App\Modules\ScheduleChanges\Http\Resources\PjAssignmentResource;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Services\PjAssignmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class PjAssignmentController extends Controller
{
    public function __construct(
        private readonly PjAssignmentService $service,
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
        $course = $request->user()->approvedPjAssignment()
            ->with('mataKuliah.segments')->first()?->mataKuliah;
        if ($course === null || $course->segments->isEmpty()) {
            return response()->json(['data' => []]);
        }

        Ruangan::ensureSeeded();
        $rooms = Ruangan::query()->whereKey($course->segments->pluck('ruangan_id')->all())->get()->keyBy('id');
        $formatted = TimeSlotCalculator::formatCourse($course, collect(), $rooms, PengaturanWaktu::current());

        return response()->json(['data' => $formatted['segments']]);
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
