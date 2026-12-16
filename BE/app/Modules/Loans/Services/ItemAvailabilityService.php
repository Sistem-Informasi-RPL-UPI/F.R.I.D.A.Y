<?php

namespace App\Modules\Loans\Services;

use App\Modules\Facilities\Models\Item;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Exceptions\RoomLoanDomainException;
use App\Modules\Loans\Models\ItemLoan;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

class ItemAvailabilityService
{
    /**
     * Calculate total reserved quantity for a single item across overlapping bookings in [startAt, endAt).
     */
    public function getReservedQuantity(
        int $itemId,
        CarbonInterface $startAt,
        CarbonInterface $endAt,
        ?int $ignoreRoomLoanId = null,
    ): int {
        $reservedMap = $this->getReservedQuantitiesMap([$itemId], $startAt, $endAt, $ignoreRoomLoanId);

        return $reservedMap[$itemId] ?? 0;
    }

    /**
     * @param  list<int>  $itemIds
     * @return array<int, int>
     */
    public function getReservedQuantitiesMap(
        array $itemIds,
        CarbonInterface $startAt,
        CarbonInterface $endAt,
        ?int $ignoreRoomLoanId = null,
    ): array {
        if ($itemIds === []) {
            return [];
        }

        $blockingStatuses = RoomLoanStatus::blockingValues();

        $rows = ItemLoan::query()
            ->selectRaw('item_loans.item_id, SUM(item_loans.quantity) as reserved_qty')
            ->leftJoin('room_loans', 'room_loans.id', '=', 'item_loans.room_loan_id')
            ->whereIn('item_loans.item_id', $itemIds)
            ->where('item_loans.borrowed_at', '<', $endAt)
            ->where('item_loans.due_at', '>', $startAt)
            ->where(function ($query) use ($blockingStatuses, $ignoreRoomLoanId): void {
                $query->where(function ($unified) use ($blockingStatuses, $ignoreRoomLoanId): void {
                    $unified->whereNotNull('item_loans.room_loan_id')
                        ->whereIn('room_loans.status', $blockingStatuses)
                        ->whereNotIn('item_loans.status', ['cancelled', 'rejected', 'returned'])
                        ->when(
                            $ignoreRoomLoanId !== null,
                            fn ($q) => $q->where('item_loans.room_loan_id', '!=', $ignoreRoomLoanId),
                        );
                })->orWhere(function ($standalone): void {
                    $standalone->whereNull('item_loans.room_loan_id')
                        ->whereIn('item_loans.status', ['pending', 'approved', 'borrowed', 'overdue']);
                });
            })
            ->groupBy('item_loans.item_id')
            ->get();

        $result = [];
        foreach ($rows as $row) {
            $result[(int) $row->item_id] = (int) $row->reserved_qty;
        }

        return $result;
    }

    /**
     * Count currently active, unreturned units across all blocking/pending item loans.
     *
     * @param  list<int>  $itemIds
     * @return array<int, int>
     */
    public function getActiveReservedQuantitiesMap(array $itemIds, ?int $ignoreRoomLoanId = null): array
    {
        if ($itemIds === []) {
            return [];
        }

        $blockingStatuses = RoomLoanStatus::blockingValues();

        $unifiedRows = ItemLoan::query()
            ->selectRaw('item_loans.item_id, item_loans.room_loan_id, MAX(item_loans.quantity) as reserved_qty')
            ->join('room_loans', 'room_loans.id', '=', 'item_loans.room_loan_id')
            ->whereIn('item_loans.item_id', $itemIds)
            ->whereNotNull('item_loans.room_loan_id')
            ->whereIn('room_loans.status', $blockingStatuses)
            ->where('item_loans.is_returned_checked', false)
            ->whereNotIn('item_loans.status', ['cancelled', 'rejected', 'returned'])
            ->when(
                $ignoreRoomLoanId !== null,
                fn ($q) => $q->where('item_loans.room_loan_id', '!=', $ignoreRoomLoanId),
            )
            ->groupBy('item_loans.item_id', 'item_loans.room_loan_id')
            ->get();

        $standaloneRows = ItemLoan::query()
            ->selectRaw('item_loans.item_id, SUM(item_loans.quantity) as reserved_qty')
            ->whereIn('item_loans.item_id', $itemIds)
            ->whereNull('item_loans.room_loan_id')
            ->where('item_loans.is_returned_checked', false)
            ->whereIn('item_loans.status', ['pending', 'approved', 'borrowed', 'overdue'])
            ->groupBy('item_loans.item_id')
            ->get();

        $result = [];
        foreach ($unifiedRows as $row) {
            $itemId = (int) $row->item_id;
            $result[$itemId] = ($result[$itemId] ?? 0) + (int) $row->reserved_qty;
        }
        foreach ($standaloneRows as $row) {
            $itemId = (int) $row->item_id;
            $result[$itemId] = ($result[$itemId] ?? 0) + (int) $row->reserved_qty;
        }

        return $result;
    }

    /**
     * Recompute and persist items.available_stock from active unreturned loans.
     *
     * @param  list<int>  $itemIds
     */
    public function syncItemsAvailableStock(array $itemIds): void
    {
        $uniqueIds = array_values(array_unique(array_map('intval', $itemIds)));
        if ($uniqueIds === []) {
            return;
        }

        $activeReserved = $this->getActiveReservedQuantitiesMap($uniqueIds);
        $items = Item::query()
            ->whereIn('id', $uniqueIds)
            ->lockForUpdate()
            ->get();

        foreach ($items as $item) {
            $reserved = $activeReserved[$item->id] ?? 0;
            $nextAvailable = max(0, (int) $item->total_stock - $reserved);
            if ((int) $item->available_stock !== $nextAvailable) {
                $item->update(['available_stock' => $nextAvailable]);
            }
        }
    }

    /**
     * Return all active items with time-range stock availability for [startAt, endAt).
     *
     * @return list<array<string, mixed>>
     */
    public function getAvailableItemsForRange(
        CarbonInterface $startAt,
        CarbonInterface $endAt,
        ?int $ignoreRoomLoanId = null,
    ): array {
        $items = Item::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get();

        $reservedMap = $this->getActiveReservedQuantitiesMap(
            $items->pluck('id')->map(fn ($id): int => (int) $id)->all(),
            $ignoreRoomLoanId,
        );

        return $items->map(function (Item $item) use ($reservedMap): array {
            $reserved = $reservedMap[$item->id] ?? 0;
            $available = max(0, (int) $item->total_stock - $reserved);

            return [
                'id' => $item->id,
                'code' => $item->code,
                'name' => $item->name,
                'category' => $item->category,
                'description' => $item->description,
                'condition' => $item->condition,
                'total_stock' => (int) $item->total_stock,
                'reserved_quantity' => $reserved,
                'available_quantity' => $available,
                'max_per_loan' => $item->max_per_loan !== null ? (int) $item->max_per_loan : null,
            ];
        })->values()->all();
    }

    /**
     * Lock requested item rows and assert sufficient available stock in [startAt, endAt).
     *
     * @param  list<array{item_id: int, quantity: int}>  $requestedItems
     * @return Collection<int, Item>
     */
    public function assertItemsAvailableForRange(
        array $requestedItems,
        CarbonInterface $startAt,
        CarbonInterface $endAt,
        ?int $ignoreRoomLoanId = null,
    ): Collection {
        $itemIds = array_values(array_unique(array_map(
            fn (array $entry): int => (int) $entry['item_id'],
            $requestedItems,
        )));

        if (count($itemIds) !== count($requestedItems)) {
            throw new RoomLoanDomainException(
                'Barang yang dipilih tidak boleh duplikat dalam satu pengajuan.',
                'duplicate_items',
                422,
            );
        }

        $items = Item::query()
            ->whereIn('id', $itemIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        if ($items->count() !== count($itemIds)) {
            throw new RoomLoanDomainException(
                'Sebagian barang tidak ditemukan.',
                'item_not_found',
                422,
            );
        }

        $reservedMap = $this->getActiveReservedQuantitiesMap($itemIds, $ignoreRoomLoanId);
        $shortages = [];

        foreach ($requestedItems as $entry) {
            $itemId = (int) $entry['item_id'];
            $requestedQty = (int) $entry['quantity'];
            /** @var Item $item */
            $item = $items->get($itemId);

            if (! $item->is_active) {
                throw new RoomLoanDomainException(
                    "Barang \"{$item->name}\" sedang tidak aktif untuk dipinjam.",
                    'item_unavailable',
                    422,
                );
            }

            if ($item->max_per_loan !== null && $requestedQty > (int) $item->max_per_loan) {
                throw new RoomLoanDomainException(
                    "Jumlah barang \"{$item->name}\" ({$requestedQty} unit) melebihi batas maksimal peminjaman organisasi ({$item->max_per_loan} unit).",
                    'item_max_per_loan_exceeded',
                    422,
                );
            }

            $reserved = $reservedMap[$itemId] ?? 0;
            $available = max(0, (int) $item->total_stock - $reserved);

            if ($requestedQty < 1 || $requestedQty > $available) {
                $shortages[] = [
                    'item_id' => $itemId,
                    'item_name' => $item->name,
                    'requested_quantity' => $requestedQty,
                    'available_quantity' => $available,
                    'total_stock' => (int) $item->total_stock,
                ];
            }
        }

        if ($shortages !== []) {
            $first = $shortages[0];
            throw new RoomLoanDomainException(
                "Stok barang \"{$first['item_name']}\" pada rentang waktu tersebut tidak mencukupi (tersedia {$first['available_quantity']}, diminta {$first['requested_quantity']}).",
                'insufficient_item_stock',
                422,
                ['shortages' => $shortages],
            );
        }

        return $items;
    }
}
