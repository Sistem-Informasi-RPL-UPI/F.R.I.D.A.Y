<?php

namespace App\Modules\Loans\Services;

use App\Models\User;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanDocumentType;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Exceptions\RoomLoanDomainException;
use App\Modules\Loans\Models\ItemLoan;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Notifications\RoomLoanStatusNotification;
use App\Modules\ScheduleChanges\Services\RoomAvailabilityService;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class OrganizationRoomLoanService
{
    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
        private readonly ItemAvailabilityService $itemAvailabilityService,
        private readonly RoomLoanDocumentService $documentService,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public function submit(User $organization, array $payload): RoomLoan
    {
        $loan = DB::transaction(function () use ($organization, $payload): RoomLoan {
            $dates = $payload['booking_dates'] ?? [$payload['booking_date']];
            sort($dates);
            $bookingDateString = $dates[0];
            $lastDate = $dates[count($dates) - 1];
            $bookingDate = Carbon::parse($bookingDateString)->startOfDay();

            if ($bookingDateString < now()->toDateString()) {
                throw new RoomLoanDomainException(
                    'Tanggal peminjaman tidak boleh di masa lalu.',
                    'booking_date_in_past',
                    422,
                );
            }

            [$startTime, $endTime, $timeInputMode] = $this->resolveBookingTimes(
                payload: $payload,
                targetDayOfWeek: $bookingDate->dayOfWeekIso,
            );
            $perDateTimes = $this->resolvePerDateTimes($payload, $dates, $startTime, $endTime);
            [$firstStart, $firstEnd] = $perDateTimes[$bookingDateString];
            [, $lastEnd] = $perDateTimes[$lastDate];

            $startAt = Carbon::parse($bookingDateString.' '.$firstStart);
            $endAt = Carbon::parse($lastDate.' '.$lastEnd);

            $rawRoomId = $payload['room_id'] ?? null;
            $roomId = $rawRoomId !== null && $rawRoomId !== '' ? (int) $rawRoomId : null;
            $requestedItems = $this->normalizeRequestedItems($payload);

            if ($roomId === null && $requestedItems === []) {
                throw new RoomLoanDomainException(
                    'Pilih minimal satu ruangan atau satu barang untuk diajukan.',
                    'room_or_items_required',
                    422,
                );
            }

            $attendeeCount = null;
            $room = null;
            if ($roomId !== null) {
                $room = Room::query()
                    ->whereKey($roomId)
                    ->lockForUpdate()
                    ->firstOrFail();

                $attendeeCount = (int) ($payload['attendee_count'] ?? 0);
                if (! $room->is_active || ! $room->is_bookable) {
                    throw new RoomLoanDomainException(
                        'Ruangan sedang tidak tersedia untuk peminjaman.',
                        'room_unavailable',
                        422,
                    );
                }
                if ($attendeeCount < 1) {
                    throw new RoomLoanDomainException(
                        'Jumlah peserta wajib diisi saat meminjam ruangan.',
                        'attendee_count_required',
                        422,
                    );
                }
                if ($attendeeCount > $room->capacity) {
                    throw new RoomLoanDomainException(
                        "Jumlah peserta ({$attendeeCount}) melebihi kapasitas maksimal ruangan ({$room->capacity} orang).",
                        'room_capacity_exceeded',
                        422,
                    );
                }
            }

            foreach ($dates as $date) {
                [$dateStart, $dateEnd] = $perDateTimes[$date];
                if ($room !== null) {
                    $conflictResult = $this->availabilityService->checkRoomLoanConflicts(
                        room: $room,
                        bookingDate: Carbon::parse($date),
                        startTime: $dateStart,
                        endTime: $dateEnd,
                    );

                    if ($conflictResult['has_conflict']) {
                        throw new RoomLoanDomainException(
                            count($dates) > 1
                                ? "Slot ruangan pada {$date} bertabrakan dengan jadwal lain."
                                : 'Slot ruangan sudah terpakai atau bertabrakan dengan jadwal lain.',
                            'slot_already_taken',
                            409,
                            ['booking_date' => $date, 'conflicts' => $conflictResult['conflicts']],
                        );
                    }
                }

                if ($requestedItems !== []) {
                    try {
                        $this->itemAvailabilityService->assertItemsAvailableForRange(
                            requestedItems: $requestedItems,
                            startAt: Carbon::parse($date.' '.$dateStart),
                            endAt: Carbon::parse($date.' '.$dateEnd),
                        );
                    } catch (RoomLoanDomainException $exception) {
                        if (count($dates) === 1) {
                            throw $exception;
                        }

                        throw new RoomLoanDomainException(
                            "Tanggal {$date}. ".$exception->getMessage(),
                            $exception->errorCode,
                            $exception->httpStatus,
                            ['booking_date' => $date, ...$exception->details],
                        );
                    }
                }
            }

            [$organizationName, $picName, $picPhone] = $this->resolveOrganizationIdentity($organization, $payload);
            $eventName = trim((string) $payload['event_name']);

            $loan = RoomLoan::query()->create([
                'approval_code' => null,
                'user_id' => $organization->id,
                'room_id' => $roomId,
                'event_name' => $eventName,
                'organization_name' => $organizationName,
                'pic_name' => $picName,
                'pic_phone' => $picPhone,
                'purpose' => $eventName,
                'event_description' => $payload['event_description'] ?? null,
                'booking_date' => $bookingDateString,
                'start_time' => $firstStart,
                'end_time' => $firstEnd,
                'time_input_mode' => $timeInputMode,
                'start_at' => $startAt,
                'end_at' => $endAt,
                'attendee_count' => $attendeeCount,
                'status' => RoomLoanStatus::AwaitingFinalDocument->value,
                'expires_at' => $startAt,
                'notes' => $payload['notes'] ?? null,
            ]);

            $loan->extraDates()->createMany(array_map(
                fn (string $date): array => ['booking_date' => $date],
                array_slice($dates, 1),
            ));

            foreach ($dates as $date) {
                [$dateStart, $dateEnd] = $perDateTimes[$date];
                foreach ($requestedItems as $entry) {
                    ItemLoan::query()->create([
                        'user_id' => $organization->id,
                        'room_loan_id' => $loan->id,
                        'item_id' => $entry['item_id'],
                        'quantity' => $entry['quantity'],
                        'purpose' => $eventName,
                        'borrowed_at' => Carbon::parse($date.' '.$dateStart),
                        'due_at' => Carbon::parse($date.' '.$dateEnd),
                        'is_returned_checked' => false,
                        'status' => 'reserved',
                    ]);
                }
            }

            if ($requestedItems !== []) {
                $this->itemAvailabilityService->syncItemsAvailableStock(
                    array_map(fn (array $entry): int => (int) $entry['item_id'], $requestedItems),
                );
            }

            return $loan->load($this->defaultRelations());
        });

        $targetLabel = $this->formatTargetLabel($loan);
        $eventName = $loan->event_name ?? $loan->purpose;
        $this->sendStatusNotification(
            $loan,
            "Pengajuan peminjaman {$targetLabel} untuk kegiatan \"{$eventName}\" berhasil disimpan. Silakan urus dokumen manual dan unggah dokumen final sebelum kegiatan dimulai.",
        );

        return $loan;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return Collection<int, RoomLoan>
     */
    public function submitBatch(User $organization, array $payload): Collection
    {
        $rawRoomIds = $payload['room_ids'] ?? (isset($payload['room_id']) ? [$payload['room_id']] : []);
        $roomIds = array_values(array_unique(array_map('intval', is_array($rawRoomIds) ? $rawRoomIds : [])));

        if ($roomIds === []) {
            throw new RoomLoanDomainException(
                'Pilih minimal satu ruangan untuk peminjaman.',
                'room_required',
                422,
            );
        }

        $loans = DB::transaction(function () use ($organization, $payload, $roomIds): Collection {
            $dates = $payload['booking_dates'] ?? [$payload['booking_date']];
            sort($dates);
            $bookingDateString = $dates[0];
            $lastDate = $dates[count($dates) - 1];
            $bookingDate = Carbon::parse($bookingDateString)->startOfDay();

            if ($bookingDateString < now()->toDateString()) {
                throw new RoomLoanDomainException(
                    'Tanggal peminjaman tidak boleh di masa lalu.',
                    'booking_date_in_past',
                    422,
                );
            }

            [$startTime, $endTime, $timeInputMode] = $this->resolveBookingTimes(
                payload: $payload,
                targetDayOfWeek: $bookingDate->dayOfWeekIso,
            );
            $perDateTimes = $this->resolvePerDateTimes($payload, $dates, $startTime, $endTime);
            [$firstStart, $firstEnd] = $perDateTimes[$bookingDateString];
            [, $lastEnd] = $perDateTimes[$lastDate];

            $startAt = Carbon::parse($bookingDateString.' '.$firstStart);
            $endAt = Carbon::parse($lastDate.' '.$lastEnd);
            $attendeeCount = (int) ($payload['attendee_count'] ?? 0);
            $requestedItems = $this->normalizeRequestedItems($payload);

            $sortedRoomIds = $roomIds;
            sort($sortedRoomIds);
            $roomsById = Room::query()
                ->whereIn('id', $sortedRoomIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $totalCapacity = (int) $roomsById->sum('capacity');

            foreach ($dates as $date) {
                [$dateStart, $dateEnd] = $perDateTimes[$date];
                $dateCarbon = Carbon::parse($date)->startOfDay();

                foreach ($roomIds as $roomId) {
                    $room = $roomsById->get($roomId);
                    if ($room === null) {
                        throw new RoomLoanDomainException(
                            'Ruangan tidak ditemukan.',
                            'room_unavailable',
                            422,
                        );
                    }

                    $this->assertRoomBookableForLoan(
                        room: $room,
                        bookingDate: $dateCarbon,
                        startTime: $dateStart,
                        endTime: $dateEnd,
                        attendeeCount: $attendeeCount,
                        includeRoomLabel: true,
                        maxCapacity: $totalCapacity,
                    );
                }

                if ($requestedItems !== []) {
                    $this->itemAvailabilityService->assertItemsAvailableForRange(
                        requestedItems: $requestedItems,
                        startAt: Carbon::parse($date.' '.$dateStart),
                        endAt: Carbon::parse($date.' '.$dateEnd),
                    );
                }
            }

            [$organizationName, $picName, $picPhone] = $this->resolveOrganizationIdentity($organization, $payload);
            $eventName = trim((string) $payload['event_name']);
            $createdLoans = collect();

            foreach ($roomIds as $index => $roomId) {
                /** @var Room $room */
                $room = $roomsById->get($roomId);

                $loan = RoomLoan::query()->create([
                    'approval_code' => null,
                    'user_id' => $organization->id,
                    'room_id' => $room->id,
                    'event_name' => $eventName,
                    'organization_name' => $organizationName,
                    'pic_name' => $picName,
                    'pic_phone' => $picPhone,
                    'purpose' => $eventName,
                    'event_description' => $payload['event_description'] ?? null,
                    'booking_date' => $bookingDateString,
                    'start_time' => $firstStart,
                    'end_time' => $firstEnd,
                    'time_input_mode' => $timeInputMode,
                    'start_at' => $startAt,
                    'end_at' => $endAt,
                    'attendee_count' => $attendeeCount,
                    'status' => RoomLoanStatus::AwaitingFinalDocument->value,
                    'expires_at' => $startAt,
                    'notes' => $payload['notes'] ?? null,
                ]);

                $loan->extraDates()->createMany(array_map(
                    fn (string $date): array => ['booking_date' => $date],
                    array_slice($dates, 1),
                ));

                if ($index === 0) {
                    foreach ($dates as $date) {
                        [$dateStart, $dateEnd] = $perDateTimes[$date];
                        foreach ($requestedItems as $entry) {
                            ItemLoan::query()->create([
                                'user_id' => $organization->id,
                                'room_loan_id' => $loan->id,
                                'item_id' => $entry['item_id'],
                                'quantity' => $entry['quantity'],
                                'purpose' => $eventName,
                                'borrowed_at' => Carbon::parse($date.' '.$dateStart),
                                'due_at' => Carbon::parse($date.' '.$dateEnd),
                                'is_returned_checked' => false,
                                'status' => 'reserved',
                            ]);
                        }
                    }
                }

                $createdLoans->push($loan->load($this->defaultRelations()));
            }

            if ($requestedItems !== []) {
                $this->itemAvailabilityService->syncItemsAvailableStock(
                    array_map(fn (array $entry): int => (int) $entry['item_id'], $requestedItems),
                );
            }

            return $createdLoans;
        });

        foreach ($loans as $loan) {
            $targetLabel = $this->formatTargetLabel($loan);
            $eventName = $loan->event_name ?? $loan->purpose;
            $this->sendStatusNotification(
                $loan,
                "Pengajuan peminjaman {$targetLabel} untuk kegiatan \"{$eventName}\" berhasil disimpan. Silakan urus dokumen manual dan unggah dokumen final sebelum kegiatan dimulai.",
            );
        }

        return $loans;
    }

    /**
     * @param  UploadedFile|array<int, UploadedFile>  $finalFile
     */
    public function uploadFinalDocument(User $organization, RoomLoan $loan, UploadedFile|array $finalFile): RoomLoan
    {
        $files = is_array($finalFile) ? array_values($finalFile) : [$finalFile];

        $updated = DB::transaction(function () use ($organization, $loan, $files): RoomLoan {
            $locked = RoomLoan::query()
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->user_id !== $organization->id) {
                throw new RoomLoanDomainException(
                    'Anda tidak memiliki izin mengunggah dokumen final untuk pengajuan ini.',
                    'forbidden',
                    403,
                );
            }

            if (! in_array($locked->status, [
                RoomLoanStatus::AwaitingFinalDocument->value,
                RoomLoanStatus::NeedsRevision->value,
            ], true)) {
                throw new RoomLoanDomainException(
                    'Dokumen final hanya dapat diunggah saat pengajuan berstatus Menunggu Dokumen Final atau Perlu Revisi.',
                    'invalid_loan_state',
                    422,
                );
            }

            foreach ($files as $index => $file) {
                $this->documentService->storeDocument(
                    loan: $locked,
                    file: $file,
                    type: RoomLoanDocumentType::FinalArchive,
                    uploader: $organization,
                    replaceCurrent: $index === 0,
                );
            }

            $locked->update([
                'status' => RoomLoanStatus::PendingArchiveVerification->value,
                'final_document_submitted_at' => now(),
                'revision_stage' => null,
                'expires_at' => null,
                'midpoint_reminded_at' => null,
            ]);

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        $targetLabel = $this->formatTargetLabel($updated);
        $eventName = $updated->event_name ?? $updated->purpose;
        $this->sendStatusNotification(
            $updated,
            "Dokumen final untuk \"{$eventName}\" ({$targetLabel}) berhasil diunggah dan menunggu verifikasi Bagian Arsip.",
        );

        return $updated;
    }

    public function verifyArchive(
        User $verifier,
        RoomLoan $loan,
        string $decision,
        ?string $revisionNote = null,
    ): RoomLoan {
        if (! $verifier->canVerifyArchive()) {
            throw new RoomLoanDomainException(
                'Hanya Bagian Arsip atau Admin Utama yang dapat memverifikasi dokumen final.',
                'forbidden',
                403,
            );
        }

        $updated = DB::transaction(function () use ($verifier, $loan, $decision, $revisionNote): RoomLoan {
            $locked = RoomLoan::query()
                ->with('itemLoans')
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== RoomLoanStatus::PendingArchiveVerification->value) {
                throw new RoomLoanDomainException(
                    'Hanya pengajuan berstatus Menunggu Verifikasi Arsip yang dapat diproses.',
                    'invalid_loan_state',
                    422,
                );
            }

            if ($decision === 'approve') {
                $hasItems = $locked->itemLoans->isNotEmpty();
                $hasUnreturnedItems = $locked->itemLoans->contains(
                    fn (ItemLoan $itemLoan): bool => ! $itemLoan->is_returned_checked,
                );

                $nextStatus = $hasUnreturnedItems
                    ? RoomLoanStatus::AwaitingItemReturn->value
                    : RoomLoanStatus::Completed->value;

                $now = now();
                $locked->update([
                    'status' => $nextStatus,
                    'archived_by' => $verifier->id,
                    'archived_at' => $now,
                    'reviewed_by' => $verifier->id,
                    'reviewed_at' => $now,
                    'items_returned_at' => ($hasItems && ! $hasUnreturnedItems) ? $now : $locked->items_returned_at,
                    'revision_stage' => null,
                    'revision_note' => null,
                    'rejection_reason' => null,
                    'expires_at' => null,
                    'midpoint_reminded_at' => null,
                ]);

                if ($hasItems) {
                    $this->itemAvailabilityService->syncItemsAvailableStock(
                        $locked->itemLoans->pluck('item_id')->map(fn ($id): int => (int) $id)->all(),
                    );
                }
            } elseif ($decision === 'needs_revision') {
                $trimmed = trim((string) $revisionNote);
                if ($trimmed === '') {
                    throw new RoomLoanDomainException(
                        'Catatan revisi wajib diisi saat mengembalikan dokumen ke Ormawa.',
                        'revision_note_required',
                        422,
                    );
                }

                $locked->update([
                    'status' => RoomLoanStatus::NeedsRevision->value,
                    'revision_stage' => 'final',
                    'revision_note' => $trimmed,
                    'reviewed_by' => $verifier->id,
                    'reviewed_at' => now(),
                    'expires_at' => $locked->start_at,
                    'midpoint_reminded_at' => null,
                ]);
            } else {
                throw new RoomLoanDomainException(
                    'Keputusan verifikasi arsip tidak valid.',
                    'invalid_decision',
                    422,
                );
            }

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        $targetLabel = $this->formatTargetLabel($updated);
        $eventName = $updated->event_name ?? $updated->purpose;
        $title = match ($updated->status) {
            RoomLoanStatus::Completed->value => "Dokumen final \"{$eventName}\" ({$targetLabel}) telah diverifikasi Arsip. Pengajuan selesai dan masuk arsip digital.",
            RoomLoanStatus::AwaitingItemReturn->value => "Dokumen final \"{$eventName}\" ({$targetLabel}) valid. Silakan ceklis pengembalian barang setelah kegiatan selesai.",
            default => "Dokumen final \"{$eventName}\" ({$targetLabel}) memerlukan revisi. Catatan Arsip: {$updated->revision_note}",
        };
        $this->sendStatusNotification($updated, $title);

        return $updated;
    }

    /**
     * @param  list<array{item_loan_id: int, is_returned_checked: bool, return_condition_note?: string|null}>  $returnedItems
     */
    public function confirmItemsReturn(User $organization, RoomLoan $loan, array $returnedItems): RoomLoan
    {
        $wasCompleted = false;

        $updated = DB::transaction(function () use ($organization, $loan, $returnedItems, &$wasCompleted): RoomLoan {
            $locked = RoomLoan::query()
                ->with('itemLoans')
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->user_id !== $organization->id) {
                throw new RoomLoanDomainException(
                    'Anda tidak memiliki izin memperbarui daftar pengembalian barang pengajuan ini.',
                    'forbidden',
                    403,
                );
            }

            if ($locked->itemLoans->isEmpty()) {
                throw new RoomLoanDomainException(
                    'Pengajuan ini tidak memiliki barang yang dipinjam.',
                    'no_items_on_loan',
                    422,
                );
            }

            if ($locked->status !== RoomLoanStatus::AwaitingItemReturn->value) {
                throw new RoomLoanDomainException(
                    'Ceklis pengembalian barang hanya tersedia saat pengajuan berstatus Menunggu Pengembalian Barang.',
                    'invalid_loan_state',
                    422,
                );
            }

            $itemLoansById = $locked->itemLoans->keyBy('id');
            $now = now();
            $isMultiDate = $locked->extraDates()->exists();

            foreach ($returnedItems as $entry) {
                $itemLoanId = (int) $entry['item_loan_id'];
                /** @var ItemLoan|null $itemLoan */
                $itemLoan = $itemLoansById->get($itemLoanId);

                if ($itemLoan === null) {
                    throw new RoomLoanDomainException(
                        'Barang yang dipilih tidak termasuk dalam pengajuan ini.',
                        'invalid_item_loan',
                        422,
                    );
                }

                $checked = (bool) $entry['is_returned_checked'];
                $note = isset($entry['return_condition_note']) ? trim((string) $entry['return_condition_note']) : null;
                $note = $note !== '' ? $note : null;

                $itemLoan->update([
                    'is_returned_checked' => $checked,
                    'returned_checked_at' => $checked ? ($itemLoan->returned_checked_at ?? $now) : null,
                    'returned_checked_by' => $checked ? $organization->id : null,
                    'return_condition_note' => $note,
                    'status' => $checked ? 'returned' : 'reserved',
                    'returned_at' => $checked ? ($itemLoan->returned_at ?? $now) : null,
                ]);
            }

            $refreshedItems = $locked->itemLoans()->get();
            $allReturned = $refreshedItems->every(fn (ItemLoan $item): bool => $item->is_returned_checked);

            if ($allReturned) {
                $locked->update([
                    'status' => RoomLoanStatus::Completed->value,
                    'items_returned_at' => $now,
                ]);
                $wasCompleted = true;
            }

            $this->itemAvailabilityService->syncItemsAvailableStock(
                $refreshedItems->pluck('item_id')->map(fn ($id): int => (int) $id)->all(),
            );

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        if ($wasCompleted) {
            $targetLabel = $this->formatTargetLabel($updated);
            $eventName = $updated->event_name ?? $updated->purpose;
            $this->sendStatusNotification(
                $updated,
                "Seluruh barang pada \"{$eventName}\" ({$targetLabel}) telah diceklis dikembalikan. Pengajuan selesai dan masuk arsip digital.",
            );
        }

        return $updated;
    }

    public function cancel(User $actor, RoomLoan $loan): RoomLoan
    {
        $cancelled = DB::transaction(function () use ($actor, $loan): RoomLoan {
            $locked = RoomLoan::query()
                ->with('itemLoans')
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $actor->isAdmin() && $locked->user_id !== $actor->id) {
                throw new RoomLoanDomainException(
                    'Anda tidak memiliki izin membatalkan pengajuan ini.',
                    'forbidden',
                    403,
                );
            }

            if (! in_array($locked->status, RoomLoanStatus::cancellableValues(), true)) {
                throw new RoomLoanDomainException(
                    'Hanya pengajuan aktif sebelum pengarsipan yang dapat dibatalkan.',
                    'invalid_loan_state',
                    422,
                );
            }

            $locked->update([
                'status' => RoomLoanStatus::Cancelled->value,
                'expires_at' => null,
                'midpoint_reminded_at' => null,
            ]);

            $locked->itemLoans()->update(['status' => 'cancelled']);

            $this->itemAvailabilityService->syncItemsAvailableStock(
                $locked->itemLoans->pluck('item_id')->map(fn ($id): int => (int) $id)->all(),
            );

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        $targetLabel = $this->formatTargetLabel($cancelled);
        $eventName = $cancelled->event_name ?? $cancelled->purpose;
        $this->sendStatusNotification(
            $cancelled,
            "Pengajuan peminjaman {$targetLabel} untuk \"{$eventName}\" telah dibatalkan dan slot/stok telah dilepaskan.",
        );

        return $cancelled;
    }

    /**
     * @return Collection<int, RoomLoan>
     */
    public function getCalendarEvents(CarbonInterface $startDate, CarbonInterface $endDate): Collection
    {
        $from = $startDate->toDateString();
        $through = $endDate->toDateString();

        return RoomLoan::query()
            ->with([
                'room.building',
                'user:id,name,email,nim_nip',
                'itemLoans.item',
                'extraDates',
            ])
            ->whereIn('status', RoomLoanStatus::blockingValues())
            ->where(fn ($query) => $query
                ->whereBetween('booking_date', [$from, $through])
                ->orWhereHas('extraDates', fn ($dates) => $dates->whereBetween('booking_date', [$from, $through])))
            ->orderBy('booking_date')
            ->orderBy('start_time')
            ->get();
    }

    public function sendStatusNotification(RoomLoan $loan, string $title): void
    {
        $loan->loadMissing(['user', 'room']);
        $owner = $loan->user;
        if ($owner === null) {
            return;
        }

        $statusEnum = $loan->statusEnum();
        $roomCode = $loan->room?->short_code ?? $loan->room?->code ?? 'Barang';
        $rawStart = $loan->start_time ?? $loan->start_at?->format('H:i:s');
        $rawEnd = $loan->end_time ?? $loan->end_at?->format('H:i:s');

        $owner->notify(new RoomLoanStatusNotification(
            roomLoanId: $loan->id,
            status: (string) $loan->status,
            statusLabel: $statusEnum?->label() ?? (string) $loan->status,
            eventName: (string) ($loan->event_name ?? $loan->purpose),
            roomCode: $roomCode,
            bookingDate: $loan->booking_date?->toDateString() ?? $loan->start_at?->toDateString(),
            startTime: $rawStart !== null ? $this->availabilityService->formatShortTime((string) $rawStart) : null,
            endTime: $rawEnd !== null ? $this->availabilityService->formatShortTime((string) $rawEnd) : null,
            approvalCode: null,
            revisionStage: $loan->revision_stage,
            revisionNote: $loan->revision_note,
            rejectionReason: $loan->rejection_reason,
            sikDeadlineAt: null,
            expiresAt: $loan->expires_at?->toIso8601String(),
            title: $title,
        ));
    }

    /**
     * @return list<string>
     */
    public function defaultRelations(): array
    {
        return [
            'room.building',
            'extraDates',
            'user:id,name,email,nim_nip',
            'reviewer:id,name',
            'archivedBy:id,name',
            'itemLoans.item',
            'itemLoans.returnedChecker:id,name',
            'currentDocuments.uploader:id,name',
        ];
    }

    private function formatTargetLabel(RoomLoan $loan): string
    {
        $loan->loadMissing(['room', 'itemLoans']);
        $roomCode = $loan->room?->short_code ?? $loan->room?->code;
        $hasItems = $loan->itemLoans->isNotEmpty();

        if ($roomCode !== null && $hasItems) {
            return "{$roomCode} & Barang";
        }
        if ($roomCode !== null) {
            return $roomCode;
        }

        return 'Barang';
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  list<string>  $dates
     * @return array<string, array{0: string, 1: string}>
     */
    private function resolvePerDateTimes(array $payload, array $dates, string $defaultStart, string $defaultEnd): array
    {
        $byDate = [];
        foreach (($payload['date_schedules'] ?? []) as $schedule) {
            if (is_array($schedule) && isset($schedule['booking_date'], $schedule['start_time'], $schedule['end_time'])) {
                $byDate[(string) $schedule['booking_date']] = [
                    (string) $schedule['start_time'],
                    (string) $schedule['end_time'],
                ];
            }
        }

        $result = [];
        foreach ($dates as $date) {
            $result[$date] = $byDate[$date] ?? [$defaultStart, $defaultEnd];
        }

        return $result;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array{0: string, 1: string, 2: string}
     */
    private function resolveBookingTimes(array $payload, int $targetDayOfWeek): array
    {
        $rawSlotIds = $payload['time_slot_ids'] ?? null;

        if (is_array($rawSlotIds) && $rawSlotIds !== []) {
            $slotIds = array_values(array_unique(array_map('intval', $rawSlotIds)));
            if (count($slotIds) !== count($rawSlotIds)) {
                throw new RoomLoanDomainException(
                    'Blok waktu yang dipilih tidak boleh duplikat.',
                    'invalid_time_slots',
                    422,
                );
            }

            $slots = TimeSlot::query()
                ->whereIn('id', $slotIds)
                ->orderBy('slot_order')
                ->get();

            if ($slots->count() !== count($slotIds)) {
                throw new RoomLoanDomainException(
                    'Sebagian blok waktu tidak ditemukan.',
                    'invalid_time_slots',
                    422,
                );
            }

            foreach ($slots as $index => $slot) {
                if (! $slot->is_active || $slot->day_of_week !== $targetDayOfWeek) {
                    throw new RoomLoanDomainException(
                        'Blok waktu harus aktif dan sesuai hari pelaksanaan.',
                        'invalid_time_slots',
                        422,
                    );
                }

                if ($index > 0 && $slot->slot_order !== ($slots[$index - 1]->slot_order + 1)) {
                    throw new RoomLoanDomainException(
                        'Blok waktu yang dipilih harus berurutan tanpa celah.',
                        'invalid_time_slots',
                        422,
                    );
                }
            }

            $startTime = $this->availabilityService->normalizeTime((string) $slots->first()->start_time);
            $endTime = $this->availabilityService->normalizeTime((string) $slots->last()->end_time);

            return [$startTime, $endTime, RoomLoan::MODE_SLOT];
        }

        $startTime = $this->availabilityService->normalizeTime((string) $payload['start_time']);
        $endTime = $this->availabilityService->normalizeTime((string) $payload['end_time']);
        $mode = (string) ($payload['time_input_mode'] ?? RoomLoan::MODE_MANUAL);

        if ($startTime >= $endTime) {
            throw new RoomLoanDomainException(
                'Jam selesai harus lebih besar dari jam mulai.',
                'invalid_time_range',
                422,
            );
        }

        return [$startTime, $endTime, $mode];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return list<array{item_id: int, quantity: int}>
     */
    private function normalizeRequestedItems(array $payload): array
    {
        $rawItems = is_array($payload['items'] ?? null) ? $payload['items'] : [];

        return array_values(array_map(
            fn (array $entry): array => [
                'item_id' => (int) $entry['item_id'],
                'quantity' => (int) $entry['quantity'],
            ],
            $rawItems,
        ));
    }

    private function assertRoomBookableForLoan(
        Room $room,
        CarbonInterface $bookingDate,
        string $startTime,
        string $endTime,
        int $attendeeCount,
        bool $includeRoomLabel = false,
        ?int $maxCapacity = null,
    ): void {
        $roomLabel = $room->short_code ?? $room->code;

        if (! $room->is_active || ! $room->is_bookable) {
            $msg = $includeRoomLabel
                ? "Ruangan {$roomLabel} sedang tidak tersedia untuk peminjaman."
                : 'Ruangan sedang tidak tersedia untuk peminjaman.';

            throw new RoomLoanDomainException($msg, 'room_unavailable', 422);
        }

        if ($attendeeCount < 1) {
            throw new RoomLoanDomainException(
                'Jumlah peserta wajib diisi saat meminjam ruangan.',
                'attendee_count_required',
                422,
            );
        }

        $effectiveMaxCapacity = $maxCapacity ?? $room->capacity;
        if ($attendeeCount > $effectiveMaxCapacity) {
            $msg = $maxCapacity !== null
                ? "Jumlah peserta ({$attendeeCount}) melebihi total kapasitas ruangan yang dipilih ({$effectiveMaxCapacity} orang)."
                : ($includeRoomLabel
                    ? "Jumlah peserta ({$attendeeCount}) melebihi kapasitas maksimal ruangan {$roomLabel} ({$room->capacity} orang)."
                    : "Jumlah peserta ({$attendeeCount}) melebihi kapasitas maksimal ruangan ({$room->capacity} orang).");

            throw new RoomLoanDomainException($msg, 'room_capacity_exceeded', 422);
        }

        $conflictResult = $this->availabilityService->checkRoomLoanConflicts(
            room: $room,
            bookingDate: $bookingDate,
            startTime: $startTime,
            endTime: $endTime,
        );

        if ($conflictResult['has_conflict']) {
            $msg = $includeRoomLabel
                ? "Slot ruangan {$roomLabel} sudah terpakai atau bertabrakan dengan jadwal lain."
                : 'Slot ruangan sudah terpakai atau bertabrakan dengan jadwal lain.';

            throw new RoomLoanDomainException(
                $msg,
                'slot_already_taken',
                409,
                ['conflicts' => $conflictResult['conflicts']],
            );
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array{0: string, 1: string, 2: string}
     */
    private function resolveOrganizationIdentity(User $organization, array $payload): array
    {
        $organization->loadMissing('organization');
        $profileOrgName = trim((string) ($organization->organization?->name ?? ''));
        $payloadOrgName = trim((string) ($payload['organization_name'] ?? ''));
        $organizationName = $profileOrgName !== ''
            ? $profileOrgName
            : ($payloadOrgName !== '' ? $payloadOrgName : trim((string) $organization->name));

        $payloadPicName = trim((string) ($payload['pic_name'] ?? ''));
        $picName = $payloadPicName !== '' ? $payloadPicName : trim((string) $organization->name);

        $payloadPicPhone = trim((string) ($payload['pic_phone'] ?? ''));
        $profilePhone = trim((string) ($organization->phone ?? $organization->organization?->contact_phone ?? ''));
        $picPhone = $payloadPicPhone !== '' ? $payloadPicPhone : $profilePhone;

        if ($picName === '' || $picPhone === '') {
            throw new RoomLoanDomainException(
                'Lengkapi nama penanggung jawab dan nomor telepon/WhatsApp pada Pengaturan Profil sebelum mengajukan peminjaman.',
                'profile_incomplete',
                422,
            );
        }

        return [$organizationName, $picName, $picPhone];
    }
}
