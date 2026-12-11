<?php

namespace App\Modules\Loans\Services;

use App\Models\User;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanDocumentType;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Exceptions\RoomLoanDomainException;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Notifications\RoomLoanStatusNotification;
use App\Modules\ScheduleChanges\Models\SystemSetting;
use App\Modules\ScheduleChanges\Services\BusinessDayCalculator;
use App\Modules\ScheduleChanges\Services\RoomAvailabilityService;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrganizationRoomLoanService
{
    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
        private readonly BusinessDayCalculator $businessDayCalculator,
        private readonly RoomLoanDocumentService $documentService,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public function submit(User $organization, array $payload, UploadedFile $spmFile): RoomLoan
    {
        return $this->submitBatch($organization, [
            ...$payload,
            'room_ids' => [(int) $payload['room_id']],
        ], $spmFile)->firstOrFail();
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return Collection<int, RoomLoan>
     */
    public function submitBatch(User $organization, array $payload, UploadedFile $spmFile): Collection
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

        $loans = DB::transaction(function () use ($organization, $payload, $spmFile, $roomIds): Collection {
            $bookingDate = Carbon::parse((string) $payload['booking_date'])->startOfDay();
            $bookingDateString = $bookingDate->toDateString();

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

            $startAt = Carbon::parse($bookingDateString.' '.$startTime);
            $endAt = Carbon::parse($bookingDateString.' '.$endTime);
            $attendeeCount = (int) $payload['attendee_count'];

            $deadlineDays = SystemSetting::getOrgAdminReviewDeadlineBusinessDays();
            $expiresAt = $this->capDeadlineToEventStart(
                $this->businessDayCalculator->addBusinessDays(now(), $deadlineDays),
                $startAt,
            );

            $eventName = trim((string) $payload['event_name']);
            $organizationName = ! empty($payload['organization_name'])
                ? trim((string) $payload['organization_name'])
                : $organization->name;

            $sortedRoomIds = $roomIds;
            sort($sortedRoomIds);
            $roomsById = Room::query()
                ->whereIn('id', $sortedRoomIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $createdLoans = collect();

            foreach ($roomIds as $roomId) {
                $room = $roomsById->get($roomId);
                if ($room === null) {
                    throw new RoomLoanDomainException(
                        'Ruangan tidak ditemukan.',
                        'room_unavailable',
                        422,
                    );
                }

                $roomLabel = $room->short_code ?? $room->code;

                if (! $room->is_active || ! $room->is_bookable) {
                    throw new RoomLoanDomainException(
                        "Ruangan {$roomLabel} sedang tidak tersedia untuk peminjaman.",
                        'room_unavailable',
                        422,
                    );
                }

                if ($attendeeCount > $room->capacity) {
                    throw new RoomLoanDomainException(
                        "Jumlah peserta ({$attendeeCount}) melebihi kapasitas maksimal ruangan {$roomLabel} ({$room->capacity} orang).",
                        'room_capacity_exceeded',
                        422,
                    );
                }

                $conflictResult = $this->availabilityService->checkRoomLoanConflicts(
                    room: $room,
                    bookingDate: $bookingDate,
                    startTime: $startTime,
                    endTime: $endTime,
                );

                if ($conflictResult['has_conflict']) {
                    throw new RoomLoanDomainException(
                        "Slot ruangan {$roomLabel} sudah terpakai atau bertabrakan dengan jadwal lain.",
                        'slot_already_taken',
                        409,
                        ['conflicts' => $conflictResult['conflicts']],
                    );
                }

                $loan = RoomLoan::query()->create([
                    'approval_code' => null,
                    'user_id' => $organization->id,
                    'room_id' => $room->id,
                    'event_name' => $eventName,
                    'organization_name' => $organizationName,
                    'pic_name' => trim((string) $payload['pic_name']),
                    'pic_phone' => trim((string) $payload['pic_phone']),
                    'purpose' => $eventName,
                    'event_description' => $payload['event_description'] ?? null,
                    'booking_date' => $bookingDateString,
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                    'time_input_mode' => $timeInputMode,
                    'start_at' => $startAt,
                    'end_at' => $endAt,
                    'attendee_count' => $attendeeCount,
                    'status' => RoomLoanStatus::PendingVerification->value,
                    'expires_at' => $expiresAt,
                    'notes' => $payload['notes'] ?? null,
                ]);

                $this->documentService->storeDocument(
                    loan: $loan,
                    file: $spmFile,
                    type: RoomLoanDocumentType::Spm,
                    uploader: $organization,
                );

                $createdLoans->push($loan->load($this->defaultRelations()));
            }

            return $createdLoans;
        });

        foreach ($loans as $loan) {
            $roomCode = $loan->room?->short_code ?? $loan->room?->code ?? 'Ruangan';
            $eventName = $loan->event_name ?? $loan->purpose;
            $this->sendStatusNotification(
                $loan,
                "Pengajuan peminjaman {$roomCode} untuk kegiatan \"{$eventName}\" berhasil dikirim dan menunggu verifikasi admin.",
            );
        }

        return $loans;
    }

    public function verifyInitial(
        User $admin,
        RoomLoan $loan,
        string $decision,
        ?UploadedFile $suratPengantarFile = null,
        ?string $revisionNote = null,
        ?string $rejectionReason = null,
    ): RoomLoan {
        $updated = DB::transaction(function () use (
            $admin,
            $loan,
            $decision,
            $suratPengantarFile,
            $revisionNote,
            $rejectionReason,
        ): RoomLoan {
            $locked = RoomLoan::query()
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== RoomLoanStatus::PendingVerification->value) {
                throw new RoomLoanDomainException(
                    'Hanya pengajuan berstatus Menunggu Verifikasi yang dapat diproses pada tahap verifikasi awal.',
                    'invalid_loan_state',
                    422,
                );
            }

            if ($decision === 'approve') {
                if ($suratPengantarFile === null) {
                    throw new RoomLoanDomainException(
                        'Surat pengantar wajib diunggah saat menyetujui verifikasi awal.',
                        'surat_pengantar_required',
                        422,
                    );
                }

                $this->documentService->storeDocument(
                    loan: $locked,
                    file: $suratPengantarFile,
                    type: RoomLoanDocumentType::SuratPengantar,
                    uploader: $admin,
                );

                $sikDeadline = $this->capDeadlineToEventStart(
                    $this->businessDayCalculator->addBusinessDays(now(), SystemSetting::getOrgSikDeadlineBusinessDays()),
                    $locked->start_at,
                );

                $locked->update([
                    'status' => RoomLoanStatus::AwaitingSik->value,
                    'verified_by' => $admin->id,
                    'verified_at' => now(),
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => now(),
                    'revision_stage' => null,
                    'revision_note' => null,
                    'rejection_reason' => null,
                    'sik_deadline_at' => $sikDeadline,
                    'expires_at' => $sikDeadline,
                    'midpoint_reminded_at' => null,
                ]);
            } elseif ($decision === 'needs_revision') {
                $this->applyRevisionRequest($locked, $admin, RoomLoan::REVISION_STAGE_INITIAL, $revisionNote);
            } else {
                $this->applyRejection($locked, $admin, $rejectionReason);
            }

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        $roomCode = $updated->room?->short_code ?? $updated->room?->code ?? 'Ruangan';
        $eventName = $updated->event_name ?? $updated->purpose;
        $title = match ($updated->status) {
            RoomLoanStatus::AwaitingSik->value => "Verifikasi awal \"{$eventName}\" ({$roomCode}) disetujui. Surat pengantar siap diunduh; silakan unggah scan SIK sebelum tenggat.",
            RoomLoanStatus::NeedsRevision->value => "Pengajuan \"{$eventName}\" ({$roomCode}) memerlukan revisi berkas awal. Catatan: {$updated->revision_note}",
            default => "Pengajuan \"{$eventName}\" ({$roomCode}) ditolak admin. Alasan: {$updated->rejection_reason}",
        };
        $this->sendStatusNotification($updated, $title);

        return $updated;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  array<int, UploadedFile>  $supportingFiles
     */
    public function revise(
        User $organization,
        RoomLoan $loan,
        array $payload,
        ?UploadedFile $spmFile = null,
        ?UploadedFile $sikFile = null,
        array $supportingFiles = [],
    ): RoomLoan {
        $updated = DB::transaction(function () use (
            $organization,
            $loan,
            $payload,
            $spmFile,
            $sikFile,
            $supportingFiles,
        ): RoomLoan {
            $locked = RoomLoan::query()
                ->with('room')
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->user_id !== $organization->id) {
                throw new RoomLoanDomainException(
                    'Anda tidak memiliki izin merevisi pengajuan ini.',
                    'forbidden',
                    403,
                );
            }

            if ($locked->status !== RoomLoanStatus::NeedsRevision->value) {
                throw new RoomLoanDomainException(
                    'Hanya pengajuan berstatus Perlu Revisi yang dapat diperbaiki.',
                    'invalid_loan_state',
                    422,
                );
            }

            $adminDeadline = $this->capDeadlineToEventStart(
                $this->businessDayCalculator->addBusinessDays(now(), SystemSetting::getOrgAdminReviewDeadlineBusinessDays()),
                $locked->start_at,
            );

            if ($locked->revision_stage === RoomLoan::REVISION_STAGE_SIK) {
                if ($sikFile === null) {
                    throw new RoomLoanDomainException(
                        'File scan SIK yang telah diperbaiki wajib diunggah.',
                        'sik_file_required',
                        422,
                    );
                }

                $this->documentService->storeDocument(
                    loan: $locked,
                    file: $sikFile,
                    type: RoomLoanDocumentType::Sik,
                    uploader: $organization,
                );

                if ($supportingFiles !== []) {
                    $this->documentService->storeSupportingDocuments($locked, $supportingFiles, $organization);
                }

                $locked->update([
                    'status' => RoomLoanStatus::VerifyingSik->value,
                    'sik_submitted_at' => now(),
                    'revision_stage' => null,
                    'revision_note' => null,
                    'expires_at' => $adminDeadline,
                    'midpoint_reminded_at' => null,
                ]);
            } else {
                if ($spmFile === null) {
                    throw new RoomLoanDomainException(
                        'File SPM yang telah diperbaiki wajib diunggah.',
                        'spm_file_required',
                        422,
                    );
                }

                $updates = [
                    'status' => RoomLoanStatus::PendingVerification->value,
                    'revision_stage' => null,
                    'revision_note' => null,
                    'expires_at' => $adminDeadline,
                    'midpoint_reminded_at' => null,
                ];

                if (array_key_exists('attendee_count', $payload) && $payload['attendee_count'] !== null) {
                    $attendeeCount = (int) $payload['attendee_count'];
                    $capacity = (int) ($locked->room?->capacity ?? 0);
                    if ($attendeeCount > $capacity) {
                        throw new RoomLoanDomainException(
                            "Jumlah peserta ({$attendeeCount}) melebihi kapasitas maksimal ruangan ({$capacity} orang).",
                            'room_capacity_exceeded',
                            422,
                        );
                    }
                    $updates['attendee_count'] = $attendeeCount;
                }

                if (! empty($payload['event_name'])) {
                    $eventName = trim((string) $payload['event_name']);
                    $updates['event_name'] = $eventName;
                    $updates['purpose'] = $eventName;
                }
                if (! empty($payload['pic_name'])) {
                    $updates['pic_name'] = trim((string) $payload['pic_name']);
                }
                if (! empty($payload['pic_phone'])) {
                    $updates['pic_phone'] = trim((string) $payload['pic_phone']);
                }
                if (array_key_exists('event_description', $payload)) {
                    $updates['event_description'] = $payload['event_description'];
                }
                if (array_key_exists('notes', $payload)) {
                    $updates['notes'] = $payload['notes'];
                }

                $this->documentService->storeDocument(
                    loan: $locked,
                    file: $spmFile,
                    type: RoomLoanDocumentType::Spm,
                    uploader: $organization,
                );

                $locked->update($updates);
            }

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        $roomCode = $updated->room?->short_code ?? $updated->room?->code ?? 'Ruangan';
        $eventName = $updated->event_name ?? $updated->purpose;
        $title = $updated->status === RoomLoanStatus::VerifyingSik->value
            ? "Perbaikan scan SIK untuk \"{$eventName}\" ({$roomCode}) berhasil dikirim ulang dan menunggu verifikasi admin."
            : "Perbaikan berkas SPM untuk \"{$eventName}\" ({$roomCode}) berhasil dikirim ulang dan menunggu verifikasi admin.";
        $this->sendStatusNotification($updated, $title);

        return $updated;
    }

    /**
     * @param  array<int, UploadedFile>  $supportingFiles
     */
    public function submitSik(
        User $organization,
        RoomLoan $loan,
        UploadedFile $sikFile,
        array $supportingFiles = [],
    ): RoomLoan {
        $updated = DB::transaction(function () use ($organization, $loan, $sikFile, $supportingFiles): RoomLoan {
            $locked = RoomLoan::query()
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->user_id !== $organization->id) {
                throw new RoomLoanDomainException(
                    'Anda tidak memiliki izin mengunggah SIK untuk pengajuan ini.',
                    'forbidden',
                    403,
                );
            }

            if ($locked->status !== RoomLoanStatus::AwaitingSik->value) {
                throw new RoomLoanDomainException(
                    'Upload SIK hanya tersedia untuk pengajuan berstatus Menunggu SIK.',
                    'invalid_loan_state',
                    422,
                );
            }

            $this->documentService->storeDocument(
                loan: $locked,
                file: $sikFile,
                type: RoomLoanDocumentType::Sik,
                uploader: $organization,
            );

            if ($supportingFiles !== []) {
                $this->documentService->storeSupportingDocuments($locked, $supportingFiles, $organization);
            }

            $adminDeadline = $this->capDeadlineToEventStart(
                $this->businessDayCalculator->addBusinessDays(now(), SystemSetting::getOrgAdminReviewDeadlineBusinessDays()),
                $locked->start_at,
            );

            $locked->update([
                'status' => RoomLoanStatus::VerifyingSik->value,
                'sik_submitted_at' => now(),
                'expires_at' => $adminDeadline,
                'midpoint_reminded_at' => null,
            ]);

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        $roomCode = $updated->room?->short_code ?? $updated->room?->code ?? 'Ruangan';
        $eventName = $updated->event_name ?? $updated->purpose;
        $this->sendStatusNotification(
            $updated,
            "Scan SIK untuk \"{$eventName}\" ({$roomCode}) berhasil diunggah dan menunggu verifikasi akhir admin.",
        );

        return $updated;
    }

    public function verifySik(
        User $admin,
        RoomLoan $loan,
        string $decision,
        ?UploadedFile $finalFile = null,
        ?string $revisionNote = null,
        ?string $rejectionReason = null,
    ): RoomLoan {
        $updated = DB::transaction(function () use (
            $admin,
            $loan,
            $decision,
            $finalFile,
            $revisionNote,
            $rejectionReason,
        ): RoomLoan {
            $locked = RoomLoan::query()
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== RoomLoanStatus::VerifyingSik->value) {
                throw new RoomLoanDomainException(
                    'Hanya pengajuan berstatus Verifikasi SIK yang dapat diproses pada tahap ini.',
                    'invalid_loan_state',
                    422,
                );
            }

            if ($decision === 'approve') {
                $approvalCode = $locked->approval_code ?: $this->generateUniqueApprovalCode($locked);

                if ($finalFile !== null) {
                    $this->documentService->storeDocument(
                        loan: $locked,
                        file: $finalFile,
                        type: RoomLoanDocumentType::FinalArchive,
                        uploader: $admin,
                    );
                }

                $locked->update([
                    'approval_code' => $approvalCode,
                    'status' => RoomLoanStatus::Approved->value,
                    'sik_verified_by' => $admin->id,
                    'sik_verified_at' => now(),
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => now(),
                    'revision_stage' => null,
                    'revision_note' => null,
                    'rejection_reason' => null,
                    'expires_at' => null,
                    'midpoint_reminded_at' => null,
                ]);
            } elseif ($decision === 'needs_revision') {
                $this->applyRevisionRequest($locked, $admin, RoomLoan::REVISION_STAGE_SIK, $revisionNote);
            } else {
                $this->applyRejection($locked, $admin, $rejectionReason);
            }

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        $roomCode = $updated->room?->short_code ?? $updated->room?->code ?? 'Ruangan';
        $eventName = $updated->event_name ?? $updated->purpose;
        $title = match ($updated->status) {
            RoomLoanStatus::Approved->value => "Peminjaman {$roomCode} untuk \"{$eventName}\" DISETUJUI (Kode Bukti: {$updated->approval_code}).",
            RoomLoanStatus::NeedsRevision->value => "Scan SIK \"{$eventName}\" ({$roomCode}) memerlukan revisi. Catatan: {$updated->revision_note}",
            default => "Pengajuan \"{$eventName}\" ({$roomCode}) ditolak pada tahap verifikasi SIK. Alasan: {$updated->rejection_reason}",
        };
        $this->sendStatusNotification($updated, $title);

        return $updated;
    }

    public function uploadFinalDocument(User $admin, RoomLoan $loan, UploadedFile $finalFile): RoomLoan
    {
        return DB::transaction(function () use ($admin, $loan, $finalFile): RoomLoan {
            $locked = RoomLoan::query()
                ->whereKey($loan->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! in_array($locked->status, [
                RoomLoanStatus::Approved->value,
                RoomLoanStatus::Completed->value,
            ], true)) {
                throw new RoomLoanDomainException(
                    'Dokumen final hanya dapat diunggah setelah pengajuan berstatus Disetujui atau Selesai.',
                    'invalid_loan_state',
                    422,
                );
            }

            $this->documentService->storeDocument(
                loan: $locked,
                file: $finalFile,
                type: RoomLoanDocumentType::FinalArchive,
                uploader: $admin,
            );

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });
    }

    public function cancel(User $actor, RoomLoan $loan): RoomLoan
    {
        $cancelled = DB::transaction(function () use ($actor, $loan): RoomLoan {
            $locked = RoomLoan::query()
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
                    'Hanya pengajuan aktif yang dapat dibatalkan.',
                    'invalid_loan_state',
                    422,
                );
            }

            $locked->update([
                'status' => RoomLoanStatus::Cancelled->value,
                'expires_at' => null,
                'midpoint_reminded_at' => null,
            ]);

            return $locked->fresh($this->defaultRelations()) ?? $locked;
        });

        $roomCode = $cancelled->room?->short_code ?? $cancelled->room?->code ?? 'Ruangan';
        $eventName = $cancelled->event_name ?? $cancelled->purpose;
        $this->sendStatusNotification(
            $cancelled,
            "Pengajuan peminjaman {$roomCode} untuk \"{$eventName}\" telah dibatalkan dan slot ruangan dilepaskan.",
        );

        return $cancelled;
    }

    public function sendStatusNotification(RoomLoan $loan, string $title): void
    {
        $loan->loadMissing(['user', 'room']);
        $owner = $loan->user;
        if ($owner === null) {
            return;
        }

        $statusEnum = $loan->statusEnum();
        $roomCode = $loan->room?->short_code ?? $loan->room?->code ?? '-';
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
            approvalCode: $loan->status === RoomLoanStatus::Approved->value ? $loan->approval_code : null,
            revisionStage: $loan->revision_stage,
            revisionNote: $loan->revision_note,
            rejectionReason: $loan->rejection_reason,
            sikDeadlineAt: $loan->sik_deadline_at?->toIso8601String(),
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
            'user:id,name,email,nim_nip',
            'reviewer:id,name',
            'verifier:id,name',
            'sikVerifier:id,name',
            'currentDocuments.uploader:id,name',
        ];
    }

    private function applyRevisionRequest(RoomLoan $locked, User $admin, string $stage, ?string $revisionNote): void
    {
        $trimmed = trim((string) $revisionNote);
        if ($trimmed === '') {
            throw new RoomLoanDomainException(
                'Catatan revisi wajib diisi saat meminta perbaikan.',
                'revision_note_required',
                422,
            );
        }

        $revisionDeadline = $this->capDeadlineToEventStart(
            $this->businessDayCalculator->addBusinessDays(now(), SystemSetting::getOrgRevisionDeadlineBusinessDays()),
            $locked->start_at,
        );

        $locked->update([
            'status' => RoomLoanStatus::NeedsRevision->value,
            'revision_stage' => $stage,
            'revision_note' => $trimmed,
            'reviewed_by' => $admin->id,
            'reviewed_at' => now(),
            'expires_at' => $revisionDeadline,
            'midpoint_reminded_at' => null,
        ]);
    }

    private function applyRejection(RoomLoan $locked, User $admin, ?string $rejectionReason): void
    {
        $trimmed = trim((string) $rejectionReason);
        if ($trimmed === '') {
            throw new RoomLoanDomainException(
                'Alasan penolakan wajib diisi saat menolak pengajuan.',
                'rejection_reason_required',
                422,
            );
        }

        $locked->update([
            'status' => RoomLoanStatus::Rejected->value,
            'rejection_reason' => $trimmed,
            'reviewed_by' => $admin->id,
            'reviewed_at' => now(),
            'expires_at' => null,
            'midpoint_reminded_at' => null,
        ]);
    }

    private function capDeadlineToEventStart(Carbon $deadline, ?CarbonInterface $eventStartAt): Carbon
    {
        if ($eventStartAt !== null && $deadline->gt($eventStartAt)) {
            return Carbon::instance($eventStartAt);
        }

        return $deadline;
    }

    private function generateUniqueApprovalCode(RoomLoan $loan): string
    {
        $year = now()->format('Y');

        for ($attempt = 0; $attempt < 10; $attempt++) {
            $candidate = sprintf('ORG/RNG/%s/%05d-%s', $year, $loan->id, strtoupper(Str::random(4)));

            if (! RoomLoan::query()->where('approval_code', $candidate)->exists()) {
                return $candidate;
            }
        }

        throw new RoomLoanDomainException(
            'Gagal menerbitkan nomor persetujuan unik.',
            'approval_code_generation_failed',
            500,
        );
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
}
