<?php

namespace App\Modules\Loans\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Exceptions\RoomLoanDomainException;
use App\Modules\Loans\Http\Requests\ReviseOrganizationRoomLoanRequest;
use App\Modules\Loans\Http\Requests\StoreOrganizationRoomLoanRequest;
use App\Modules\Loans\Http\Requests\SubmitSikRoomLoanRequest;
use App\Modules\Loans\Http\Resources\RoomLoanResource;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Services\OrganizationRoomLoanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class OrganizationRoomLoanController extends Controller
{
    public function __construct(
        private readonly OrganizationRoomLoanService $service,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'status' => ['nullable', 'string', Rule::in(RoomLoanStatus::values())],
        ]);

        $query = RoomLoan::query()
            ->with($this->service->defaultRelations())
            ->where('user_id', $request->user()->id);

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        return RoomLoanResource::collection(
            $query->latest('id')->get(),
        );
    }

    public function show(Request $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $user = $request->user();
        if (! $user->isAdmin() && $roomLoan->user_id !== $user->id) {
            throw new RoomLoanDomainException(
                'Anda tidak memiliki izin mengakses pengajuan ini.',
                'forbidden',
                403,
            );
        }

        return new RoomLoanResource(
            $roomLoan->load([
                ...$this->service->defaultRelations(),
                'documents.uploader:id,name',
            ]),
        );
    }

    public function store(StoreOrganizationRoomLoanRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $roomIds = $validated['room_ids'] ?? null;

        if (is_array($roomIds) && count($roomIds) > 1) {
            $loans = $this->service->submitBatch(
                organization: $request->user(),
                payload: $validated,
                spmFile: $request->file('spm_file'),
            );

            return response()->json([
                'data' => RoomLoanResource::collection($loans)->resolve(),
                'meta' => ['count' => $loans->count()],
            ], 201);
        }

        if (is_array($roomIds) && count($roomIds) === 1 && empty($validated['room_id'])) {
            $validated['room_id'] = $roomIds[0];
        }

        $loan = $this->service->submit(
            organization: $request->user(),
            payload: $validated,
            spmFile: $request->file('spm_file'),
        );

        return (new RoomLoanResource($loan))
            ->response()
            ->setStatusCode(201);
    }

    public function revise(ReviseOrganizationRoomLoanRequest $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $supportingFiles = $request->file('supporting_files') ?? [];

        $updated = $this->service->revise(
            organization: $request->user(),
            loan: $roomLoan,
            payload: $request->validated(),
            spmFile: $request->file('spm_file'),
            sikFile: $request->file('sik_file'),
            supportingFiles: is_array($supportingFiles) ? $supportingFiles : [],
        );

        return new RoomLoanResource($updated);
    }

    public function submitSik(SubmitSikRoomLoanRequest $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $supportingFiles = $request->file('supporting_files') ?? [];

        $updated = $this->service->submitSik(
            organization: $request->user(),
            loan: $roomLoan,
            sikFile: $request->file('sik_file'),
            supportingFiles: is_array($supportingFiles) ? $supportingFiles : [],
        );

        return new RoomLoanResource($updated);
    }

    public function cancel(Request $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $cancelled = $this->service->cancel($request->user(), $roomLoan);

        return new RoomLoanResource($cancelled);
    }
}
