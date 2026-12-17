<?php

namespace App\Modules\Facilities\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Facilities\Models\Item;
use App\Modules\Loans\Services\ItemAvailabilityService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ItemController extends Controller
{
    public function index(Request $request, ItemAvailabilityService $itemAvailabilityService): JsonResponse
    {
        $items = Item::query()->orderBy('name')->get();
        $activeReserved = $itemAvailabilityService->getActiveReservedQuantitiesMap(
            $items->pluck('id')->map(fn ($id): int => (int) $id)->all(),
        );

        $items->each(function (Item $item) use ($activeReserved): void {
            $item->available_stock = max(0, (int) $item->total_stock - ($activeReserved[$item->id] ?? 0));
        });

        if ($request->boolean('available_only')) {
            $items = $items->filter(
                fn (Item $item): bool => $item->is_active && (int) $item->available_stock > 0,
            )->values();
        }

        return response()->json(['data' => $items]);
    }

    public function availability(Request $request, ItemAvailabilityService $itemAvailabilityService): JsonResponse
    {
        $data = $request->validate([
            'booking_date' => ['required', 'date_format:Y-m-d'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'ignore_room_loan_id' => ['nullable', 'integer'],
        ]);

        $startAt = Carbon::parse($data['booking_date'].' '.$data['start_time'].':00');
        $endAt = Carbon::parse($data['booking_date'].' '.$data['end_time'].':00');
        $ignoreId = isset($data['ignore_room_loan_id']) ? (int) $data['ignore_room_loan_id'] : null;

        return response()->json([
            'data' => $itemAvailabilityService->getAvailableItemsForRange($startAt, $endAt, $ignoreId),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:32', 'unique:items,code'],
            'name' => ['required', 'string', 'max:120'],
            'category' => ['required', 'string', 'max:64'],
            'description' => ['nullable', 'string'],
            'location' => ['nullable', 'string', 'max:160'],
            'total_stock' => ['required', 'integer', 'min:0'],
            'available_stock' => ['nullable', 'integer', 'min:0'],
            'max_per_loan' => ['nullable', 'integer', 'min:1'],
            'condition' => ['string', 'in:baik,rusak_ringan,rusak_berat'],
            'is_active' => ['boolean'],
        ]);

        if (isset($data['max_per_loan']) && (int) $data['max_per_loan'] > (int) $data['total_stock']) {
            return response()->json([
                'message' => 'Batas pinjam organisasi tidak boleh melebihi stok total.',
                'errors' => [
                    'max_per_loan' => ['Batas pinjam organisasi tidak boleh melebihi stok total.'],
                ],
            ], 422);
        }

        $data['available_stock'] = $data['available_stock'] ?? $data['total_stock'];
        $item = Item::query()->create($data);

        return response()->json(['data' => $item], 201);
    }

    public function update(Request $request, Item $item, ItemAvailabilityService $itemAvailabilityService): JsonResponse
    {
        $data = $request->validate([
            'code' => ['sometimes', 'string', 'max:32', 'unique:items,code,'.$item->id],
            'name' => ['sometimes', 'string', 'max:120'],
            'category' => ['sometimes', 'string', 'max:64'],
            'description' => ['nullable', 'string'],
            'location' => ['nullable', 'string', 'max:160'],
            'total_stock' => ['sometimes', 'integer', 'min:0'],
            'available_stock' => ['sometimes', 'integer', 'min:0'],
            'max_per_loan' => ['nullable', 'integer', 'min:1'],
            'condition' => ['string', 'in:baik,rusak_ringan,rusak_berat'],
            'is_active' => ['boolean'],
        ]);

        $effectiveTotalStock = array_key_exists('total_stock', $data)
            ? (int) $data['total_stock']
            : (int) $item->total_stock;

        if (isset($data['max_per_loan']) && (int) $data['max_per_loan'] > $effectiveTotalStock) {
            return response()->json([
                'message' => 'Batas pinjam organisasi tidak boleh melebihi stok total.',
                'errors' => [
                    'max_per_loan' => ['Batas pinjam organisasi tidak boleh melebihi stok total.'],
                ],
            ], 422);
        }

        if (array_key_exists('total_stock', $data) && ! array_key_exists('available_stock', $data)) {
            $activeReserved = $itemAvailabilityService->getActiveReservedQuantitiesMap([(int) $item->id]);
            $data['available_stock'] = max(0, $effectiveTotalStock - ($activeReserved[(int) $item->id] ?? 0));
        }

        $item->update($data);

        return response()->json(['data' => $item->fresh() ?? $item]);
    }

    public function destroy(Item $item): Response
    {
        $item->delete();

        return response()->noContent();
    }
}
