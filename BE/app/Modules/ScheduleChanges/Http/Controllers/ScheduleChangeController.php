<?php

namespace App\Modules\ScheduleChanges\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\ScheduleChanges\Http\Requests\RespondMergeRequest;
use App\Modules\ScheduleChanges\Http\Requests\ReviewScheduleChangeRequest;
use App\Modules\ScheduleChanges\Http\Requests\StoreScheduleChangeRequest;
use App\Modules\ScheduleChanges\Http\Resources\ScheduleChangeResource;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\ScheduleChanges\Services\ScheduleChangeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ScheduleChangeController extends Controller
{
    public function __construct(
        private readonly ScheduleChangeService $service,
    ) {}

    public function pjIndex(Request $request): AnonymousResourceCollection
    {
        $this->service->expireOverduePending($request->user()->id);

        $validated = $request->validate([
            'status' => ['nullable', 'string', 'in:pending,approved,rejected,cancelled,expired'],
            'change_type' => ['nullable', 'string', 'in:temporary,permanent'],
        ]);

        $query = ScheduleChange::query()
            ->with($this->defaultRelations())
            ->where('requested_by', $request->user()->id);

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }
        if (! empty($validated['change_type'])) {
            $query->where('change_type', $validated['change_type']);
        }

        return ScheduleChangeResource::collection(
            $query->latest('id')->get(),
        );
    }

    public function store(StoreScheduleChangeRequest $request): JsonResponse
    {
        $payload = $request->validated();
        if ($request->hasFile('confirmation_proof')) {
            $file = $request->file('confirmation_proof');
            $storedPath = $file->store('schedule-change-proofs', 'local');
            $payload['confirmation_proof_path'] = $storedPath;
            $payload['confirmation_proof_name'] = $file->getClientOriginalName();
        }

        $change = $this->service->submit($request->user(), $payload);

        return (new ScheduleChangeResource($change))
            ->response()
            ->setStatusCode(201);
    }

    public function downloadConfirmationProof(
        Request $request,
        ScheduleChange $scheduleChange,
    ): StreamedResponse {
        $user = $request->user();
        $isAdmin = $user && in_array($user->role, ['super_admin', 'sarpras', 'akademik', 'arsip'], true);
        if (! $isAdmin && (! $user || $scheduleChange->requested_by !== $user->id)) {
            abort(403, 'Anda tidak memiliki akses untuk melihat bukti konfirmasi ini.');
        }

        $path = $scheduleChange->confirmation_proof_path;
        if (! $path || ! Storage::disk('local')->exists($path)) {
            abort(404, 'File bukti konfirmasi tidak ditemukan.');
        }

        $filename = $scheduleChange->confirmation_proof_name ?: basename($path);

        return Storage::disk('local')->response($path, $filename);
    }

    public function storeMerge(StoreScheduleChangeRequest $request): JsonResponse
    {
        $change = $this->service->submit($request->user(), $request->validated(), forceMerge: true);

        return (new ScheduleChangeResource($change))
            ->response()
            ->setStatusCode(201);
    }

    public function mergeRequests(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'host_pj_status' => ['nullable', 'string', 'in:pending,approved,rejected'],
        ]);

        $query = ScheduleChange::query()
            ->with($this->defaultRelations())
            ->where('is_merge_request', true)
            ->where('host_pj_user_id', $request->user()->id);

        if (! empty($validated['host_pj_status'])) {
            $query->where('host_pj_status', $validated['host_pj_status']);
        }

        $items = $query
            ->orderByRaw("CASE WHEN host_pj_status = 'pending' THEN 0 ELSE 1 END")
            ->orderByRaw('CASE WHEN expires_at IS NULL THEN 1 ELSE 0 END')
            ->orderBy('expires_at')
            ->latest('id')
            ->get();

        return ScheduleChangeResource::collection($items);
    }

    public function respondMerge(RespondMergeRequest $request, ScheduleChange $scheduleChange): ScheduleChangeResource
    {
        $validated = $request->validated();

        $updated = $this->service->respondToMerge(
            hostPj: $request->user(),
            scheduleChange: $scheduleChange,
            decision: (string) $validated['decision'],
            rejectionReason: $validated['rejection_reason'] ?? null,
        );

        return new ScheduleChangeResource($updated);
    }

    public function cancel(Request $request, ScheduleChange $scheduleChange): ScheduleChangeResource
    {
        $cancelled = $this->service->cancel($request->user(), $scheduleChange);

        return new ScheduleChangeResource($cancelled);
    }

    public function adminIndex(Request $request): AnonymousResourceCollection
    {
        $this->service->expireOverduePending();

        $validated = $request->validate([
            'status' => ['nullable', 'string', 'in:pending,approved,rejected,cancelled,expired'],
            'change_type' => ['nullable', 'string', 'in:temporary,permanent'],
            'is_merge_request' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'string', 'in:newest,oldest'],
        ]);

        $query = ScheduleChange::query()->with($this->defaultRelations());

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }
        if (! empty($validated['change_type'])) {
            $query->where('change_type', $validated['change_type']);
        }
        if (array_key_exists('is_merge_request', $validated) && $validated['is_merge_request'] !== null) {
            $query->where('is_merge_request', (bool) $validated['is_merge_request']);
        }

        $sort = (string) ($validated['sort'] ?? 'newest');

        if ($sort === 'oldest') {
            $query->orderBy('created_at')->orderBy('id');
        } else {
            $query
                ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
                ->orderByRaw("CASE WHEN status = 'pending' AND expires_at IS NOT NULL THEN 0 ELSE 1 END")
                ->orderByRaw("CASE WHEN status = 'pending' THEN expires_at ELSE NULL END ASC")
                ->orderByDesc('created_at')
                ->orderByDesc('id');
        }

        $changes = $query->get();

        return ScheduleChangeResource::collection($changes);
    }

    public function review(ReviewScheduleChangeRequest $request, ScheduleChange $scheduleChange): ScheduleChangeResource
    {
        $validated = $request->validated();

        $reviewed = $this->service->review(
            admin: $request->user(),
            scheduleChange: $scheduleChange,
            decision: (string) $validated['decision'],
            rejectionReason: $validated['rejection_reason'] ?? null,
        );

        return new ScheduleChangeResource($reviewed);
    }

    /**
     * @return list<string>
     */
    private function defaultRelations(): array
    {
        return [
            'requester.studyProgram',
            'reviewer:id,name',
            'hostPj:id,name,nim_nip',
            'targetRoom.building',
            'scheduleEntry.scheduleRun',
            'scheduleEntry.room.building',
            'scheduleEntry.timeSlot',
            'scheduleRequirement.academicPeriod',
            'scheduleRequirement.course.studyProgram',
            'scheduleRequirement.lecturer',
            'scheduleRequirement.studentClass',
            'mergeTargetEntry.requirement.studentClass',
        ];
    }
}
