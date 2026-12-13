<?php

namespace App\Modules\Loans\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Exceptions\RoomLoanDomainException;
use App\Modules\Loans\Http\Requests\ConfirmItemsReturnRequest;
use App\Modules\Loans\Http\Requests\StoreOrganizationRoomLoanRequest;
use App\Modules\Loans\Http\Requests\UploadFinalRoomLoanDocumentRequest;
use App\Modules\Loans\Http\Resources\RoomLoanResource;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Services\OrganizationRoomLoanService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class OrganizationRoomLoanController extends Controller
{
    public function __construct(
        private readonly OrganizationRoomLoanService $service,
    ) {}

    public function calendar(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'month' => ['nullable', 'date_format:Y-m'],
            'start_date' => ['nullable', 'date_format:Y-m-d'],
            'end_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:start_date'],
        ]);

        if (! empty($validated['start_date']) && ! empty($validated['end_date'])) {
            $startDate = Carbon::parse($validated['start_date'])->startOfDay();
            $endDate = Carbon::parse($validated['end_date'])->endOfDay();
        } else {
            $month = ! empty($validated['month']) ? $validated['month'].'-01' : now()->startOfMonth()->toDateString();
            $startDate = Carbon::parse($month)->startOfMonth();
            $endDate = $startDate->copy()->endOfMonth();
        }

        return RoomLoanResource::collection(
            $this->service->getCalendarEvents($startDate, $endDate),
        );
    }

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
        if (! $user->canViewAllLoans() && $roomLoan->user_id !== $user->id) {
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
        );

        return (new RoomLoanResource($loan))
            ->response()
            ->setStatusCode(201);
    }

    public function uploadFinalDocument(
        UploadFinalRoomLoanDocumentRequest $request,
        RoomLoan $roomLoan,
    ): RoomLoanResource {
        $files = $request->file('final_files') ?? $request->file('final_file');

        $updated = $this->service->uploadFinalDocument(
            organization: $request->user(),
            loan: $roomLoan,
            finalFile: $files,
        );

        return new RoomLoanResource($updated);
    }

    public function confirmItemsReturn(
        ConfirmItemsReturnRequest $request,
        RoomLoan $roomLoan,
    ): RoomLoanResource {
        $validated = $request->validated();

        $updated = $this->service->confirmItemsReturn(
            organization: $request->user(),
            loan: $roomLoan,
            returnedItems: $validated['items'],
        );

        return new RoomLoanResource($updated);
    }

    public function cancel(Request $request, RoomLoan $roomLoan): RoomLoanResource
    {
        $cancelled = $this->service->cancel($request->user(), $roomLoan);

        return new RoomLoanResource($cancelled);
    }
}
