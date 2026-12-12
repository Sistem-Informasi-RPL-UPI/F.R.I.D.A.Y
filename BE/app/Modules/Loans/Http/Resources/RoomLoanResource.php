<?php

namespace App\Modules\Loans\Http\Resources;

use App\Modules\Loans\Models\ItemLoan;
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
        $archivedBy = $this->relationLoaded('archivedBy') ? $this->archivedBy : null;

        $bookingDate = $this->booking_date?->toDateString() ?? $this->start_at?->toDateString();
        $bookingDates = $this->bookingDateStrings();
        $multiDate = count($bookingDates) > 1;
        $now = now();
        $rawStart = $this->start_time ?? $this->start_at?->format('H:i:s');
        $rawEnd = $this->end_time ?? $this->end_at?->format('H:i:s');
        $dayOfWeek = $this->booking_date?->dayOfWeekIso ?? $this->start_at?->dayOfWeekIso;

        $filterDoc = function (RoomLoanDocument $doc) use ($documentService, $requestUser): bool {
            if ($requestUser !== null && $requestUser->canViewAllLoans()) {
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

        $itemsPayload = [];
        if ($this->relationLoaded('itemLoans')) {
            $itemsPayload = $this->itemLoans
                ->values()
                ->map(function (ItemLoan $itemLoan) use ($multiDate, $now): array {
                    $item = $itemLoan->relationLoaded('item') ? $itemLoan->item : null;
                    $checker = $itemLoan->relationLoaded('returnedChecker') ? $itemLoan->returnedChecker : null;

                    return [
                        'id' => $itemLoan->id,
                        'item_id' => $itemLoan->item_id,
                        'item_code' => $item?->code,
                        'item_name' => $item?->name,
                        'item_category' => $item?->category,
                        'quantity' => $itemLoan->quantity,
                        'booking_date' => $itemLoan->borrowed_at?->toDateString(),
                        'return_available' => ! $multiDate || ! $itemLoan->borrowed_at?->greaterThan($now),
                        'is_returned_checked' => (bool) $itemLoan->is_returned_checked,
                        'returned_checked_at' => $itemLoan->returned_checked_at?->toIso8601String(),
                        'returned_checked_by' => $checker ? [
                            'id' => $checker->id,
                            'name' => $checker->name,
                        ] : null,
                        'return_condition_note' => $itemLoan->return_condition_note,
                        'status' => $itemLoan->status,
                    ];
                })
                ->all();
        }

        $hasItems = $itemsPayload !== [];
        $allItemsReturned = $hasItems
            ? collect($itemsPayload)->every(fn (array $entry): bool => $entry['is_returned_checked'] === true)
            : true;

        $executionStatus = 'upcoming';
        if ($this->start_at !== null && $this->end_at !== null) {
            if ($now->gte($this->end_at)) {
                $executionStatus = 'finished';
            } elseif ($now->gte($this->start_at)) {
                $executionStatus = 'ongoing';
            }
        }

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'room_id' => $this->room_id,
            'event_name' => $this->event_name ?? $this->purpose,
            'organization_name' => $this->organization_name ?? $user?->name,
            'pic_name' => $this->pic_name,
            'pic_phone' => $this->pic_phone,
            'purpose' => $this->purpose,
            'event_description' => $this->event_description,
            'booking_date' => $bookingDate,
            'booking_dates' => $bookingDates,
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
            'execution_status' => $executionStatus,
            'is_holding_slot' => $this->isHoldingSlot(),
            'is_blocking_slot' => $this->isHoldingSlot(),
            'has_items' => $hasItems,
            'all_items_returned' => $allItemsReturned,
            'revision_note' => $this->revision_note,
            'rejection_reason' => $this->rejection_reason,
            'notes' => $this->notes,
            'final_document_submitted_at' => $this->final_document_submitted_at?->toIso8601String(),
            'archived_at' => $this->archived_at?->toIso8601String(),
            'items_returned_at' => $this->items_returned_at?->toIso8601String(),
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
            'items' => $itemsPayload,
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
            'archived_by' => $archivedBy ? [
                'id' => $archivedBy->id,
                'name' => $archivedBy->name,
            ] : null,
            'documents' => $visibleDocuments,
            'document_versions' => $this->when($this->relationLoaded('documents'), $documentVersions),
        ];
    }
}
