<?php

namespace App\Modules\Loans\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Http\Requests\VerifyArchiveRoomLoanRequest;
use App\Modules\Loans\Http\Resources\RoomLoanResource;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Services\OrganizationRoomLoanService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class AdminRoomLoanController extends Controller
{
    public function __construct(
        private readonly OrganizationRoomLoanService $service,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'status' => ['nullable', 'string', Rule::in(RoomLoanStatus::values())],
            'archived_only' => ['nullable', 'boolean'],
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
            'search' => ['nullable', 'string', 'max:120'],
        ]);

        $query = RoomLoan::query()
            ->with($this->service->defaultRelations());

        if ($request->boolean('archived_only')) {
            $query->where('status', RoomLoanStatus::Completed->value);
        } elseif (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        if (! empty($validated['room_id'])) {
            $query->where('room_id', (int) $validated['room_id']);
        }
        if (! empty($validated['search'])) {
            $term = '%'.trim((string) $validated['search']).'%';
            $query->where(function ($subQuery) use ($term): void {
                $subQuery->where('event_name', 'like', $term)
                    ->orWhere('organization_name', 'like', $term)
                    ->orWhere('pic_name', 'like', $term)
                    ->orWhere('purpose', 'like', $term);
            });
        }

        $loans = $query
            ->orderByRaw("CASE WHEN status = 'pending_archive_verification' THEN 0 WHEN status = 'needs_revision' THEN 1 WHEN status = 'awaiting_final_document' THEN 2 WHEN status = 'awaiting_item_return' THEN 3 ELSE 4 END")
            ->orderByDesc('archived_at')
            ->orderByDesc('created_at')
            ->latest('id')
            ->get();

        return RoomLoanResource::collection($loans);
    }

    public function show(RoomLoan $roomLoan): RoomLoanResource
    {
        return new RoomLoanResource(
            $roomLoan->load([
                ...$this->service->defaultRelations(),
                'documents.uploader:id,name',
            ]),
        );
    }

    public function verifyArchive(VerifyArchiveRoomLoanRequest $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $validated = $request->validated();

        $updated = $this->service->verifyArchive(
            verifier: $request->user(),
            loan: $roomLoan,
            decision: (string) $validated['decision'],
            revisionNote: $validated['revision_note'] ?? null,
        );

        return new RoomLoanResource($updated);
    }
}
