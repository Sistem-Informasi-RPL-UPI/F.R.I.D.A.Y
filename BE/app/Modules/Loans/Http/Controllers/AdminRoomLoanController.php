<?php

namespace App\Modules\Loans\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Http\Requests\UploadFinalRoomLoanDocumentRequest;
use App\Modules\Loans\Http\Requests\VerifyInitialRoomLoanRequest;
use App\Modules\Loans\Http\Requests\VerifySikRoomLoanRequest;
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
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
            'search' => ['nullable', 'string', 'max:120'],
        ]);

        $query = RoomLoan::query()
            ->with($this->service->defaultRelations());

        if (! empty($validated['status'])) {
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
                    ->orWhere('approval_code', 'like', $term);
            });
        }

        $loans = $query
            ->orderByRaw("CASE WHEN status IN ('pending_verification', 'verifying_sik') THEN 0 WHEN status = 'awaiting_sik' THEN 1 WHEN status = 'needs_revision' THEN 2 ELSE 3 END")
            ->orderByRaw('CASE WHEN expires_at IS NULL THEN 1 ELSE 0 END')
            ->orderBy('expires_at')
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

    public function verifyInitial(VerifyInitialRoomLoanRequest $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $validated = $request->validated();

        $updated = $this->service->verifyInitial(
            admin: $request->user(),
            loan: $roomLoan,
            decision: (string) $validated['decision'],
            suratPengantarFile: $request->file('surat_pengantar_file'),
            revisionNote: $validated['revision_note'] ?? null,
            rejectionReason: $validated['rejection_reason'] ?? null,
        );

        return new RoomLoanResource($updated);
    }

    public function verifySik(VerifySikRoomLoanRequest $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $validated = $request->validated();

        $updated = $this->service->verifySik(
            admin: $request->user(),
            loan: $roomLoan,
            decision: (string) $validated['decision'],
            finalFile: $request->file('final_file'),
            revisionNote: $validated['revision_note'] ?? null,
            rejectionReason: $validated['rejection_reason'] ?? null,
        );

        return new RoomLoanResource($updated);
    }

    public function uploadFinalDocument(UploadFinalRoomLoanDocumentRequest $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $updated = $this->service->uploadFinalDocument(
            admin: $request->user(),
            loan: $roomLoan,
            finalFile: $request->file('final_file'),
        );

        return new RoomLoanResource($updated);
    }
}
