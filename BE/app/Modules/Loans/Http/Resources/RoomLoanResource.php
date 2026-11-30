<?php

namespace App\Modules\Loans\Http\Resources;

use App\Modules\Loans\Enums\RoomLoanDocumentType;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Models\RoomLoanDocument;
use App\Modules\Loans\Services\RoomLoanDocumentService;
use App\Modules\ScheduleChanges\Services\RoomAvailabilityService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin RoomLoan */
class RoomLoanResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $availability = app(RoomAvailabilityService::class);
        $documentService = app(RoomLoanDocumentService::class);
        $requestUser = $request->user();

        $statusEnum = $this->statusEnum();
        $room = $this->relationLoaded('room') ? $this->room : null;
        $building = $room && $room->relationLoaded('building') ? $room->building : null;
        $user = $this->relationLoaded('user') ? $this->user : null;
        $reviewer = $this->relationLoaded('reviewer') ? $this->reviewer : null;
        $verifier = $this->relationLoaded('verifier') ? $this->verifier : null;
        $sikVerifier = $this->relationLoaded('sikVerifier') ? $this->sikVerifier : null;

        $bookingDate = $this->booking_date?->toDateString() ?? $this->start_at?->toDateString();
        $rawStart = $this->start_time ?? $this->start_at?->format('H:i:s');
        $rawEnd = $this->end_time ?? $this->end_at?->format('H:i:s');
        $dayOfWeek = $this->booking_date?->dayOfWeekIso ?? $this->start_at?->dayOfWeekIso;

        $filterDoc = function (RoomLoanDocument $doc) use ($documentService, $requestUser): bool {
            if ($requestUser !== null && $requestUser->isAdmin()) {
                return true;
            }

            return $documentService->isDocumentVisibleToOwner($this->resource, $doc);
        };

        $visibleDocuments = [];
        if ($this->relationLoaded('currentDocuments')) {
            $visibleDocuments = $this->currentDocuments
                ->filter($filterDoc)
                ->values()
                ->map(fn (RoomLoanDocument $doc): array => (new RoomLoanDocumentResource($doc))->toArray($request))
                ->all();
        }

        $documentVersions = [];
        if ($this->relationLoaded('documents')) {
            $documentVersions = $this->documents
                ->filter($filterDoc)
                ->sortByDesc('id')
                ->values()
                ->map(fn (RoomLoanDocument $doc): array => (new RoomLoanDocumentResource($doc))->toArray($request))
                ->all();
        }

        $hasSuratPengantar = collect($visibleDocuments)
            ->contains(fn (array $doc): bool => ($doc['document_type'] ?? null) === RoomLoanDocumentType::SuratPengantar->value);

        $approvalCode = $this->status === RoomLoanStatus::Approved->value ? $this->approval_code : null;

        return [
            'id' => $this->id,
            'approval_code' => $approvalCode,
            'is_approval_valid' => $this->status === RoomLoanStatus::Approved->value && $approvalCode !== null,
            'user_id' => $this->user_id,
            'room_id' => $this->room_id,
            'event_name' => $this->event_name ?? $this->purpose,
            'organization_name' => $this->organization_name ?? $user?->name,
            'pic_name' => $this->pic_name,
            'pic_phone' => $this->pic_phone,
            'purpose' => $this->purpose,
            'event_description' => $this->event_description,
            'booking_date' => $bookingDate,
            'day_of_week' => $dayOfWeek,
            'day_name' => $dayOfWeek !== null ? (RoomAvailabilityService::DAY_NAMES[$dayOfWeek] ?? (string) $dayOfWeek) : null,
            'start_time' => $rawStart !== null ? $availability->formatShortTime((string) $rawStart) : null,
            'end_time' => $rawEnd !== null ? $availability->formatShortTime((string) $rawEnd) : null,
            'time_input_mode' => $this->time_input_mode,
            'start_at' => $this->start_at?->toIso8601String(),
            'end_at' => $this->end_at?->toIso8601String(),
            'attendee_count' => $this->attendee_count,
            'status' => $this->status,
            'status_label' => $statusEnum?->label() ?? (string) $this->status,
            'is_holding_slot' => $this->isHoldingSlot(),
            'has_surat_pengantar' => $hasSuratPengantar,
            'revision_stage' => $this->revision_stage,
            'revision_note' => $this->revision_note,
            'rejection_reason' => $this->rejection_reason,
            'notes' => $this->notes,
            'verified_at' => $this->verified_at?->toIso8601String(),
            'sik_submitted_at' => $this->sik_submitted_at?->toIso8601String(),
            'sik_verified_at' => $this->sik_verified_at?->toIso8601String(),
            'sik_deadline_at' => $this->sik_deadline_at?->toIso8601String(),
            'expires_at' => $this->expires_at?->toIso8601String(),
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'room' => $room ? [
                'id' => $room->id,
                'building_id' => $room->building_id,
                'building_code' => $building?->code,
                'building_name' => $building?->name,
                'code' => $room->code,
                'short_code' => $room->short_code,
                'name' => $room->name,
                'floor' => $room->floor,
                'capacity' => $room->capacity,
                'room_type' => $room->room_type,
            ] : null,
            'user' => $user ? [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'nim_nip' => $user->nim_nip,
            ] : null,
            'reviewer' => $reviewer ? [
                'id' => $reviewer->id,
                'name' => $reviewer->name,
            ] : null,
            'verifier' => $verifier ? [
                'id' => $verifier->id,
                'name' => $verifier->name,
            ] : null,
            'sik_verifier' => $sikVerifier ? [
                'id' => $sikVerifier->id,
                'name' => $sikVerifier->name,
            ] : null,
            'documents' => $visibleDocuments,
            'document_versions' => $this->when($this->relationLoaded('documents'), $documentVersions),
        ];
    }
}
