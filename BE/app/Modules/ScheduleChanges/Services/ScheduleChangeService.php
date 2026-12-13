<?php

namespace App\Modules\ScheduleChanges\Services;

use App\Models\User;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Facilities\Models\Room;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Penjadwalan\Services\PenjadwalanSchedulingBridge;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use App\Modules\ScheduleChanges\Exceptions\ScheduleChangeDomainException;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\ScheduleChanges\Models\SystemSetting;
use App\Modules\ScheduleChanges\Notifications\MergeRequestNotification;
use App\Modules\ScheduleChanges\Notifications\ScheduleChangeStatusNotification;
use App\Modules\Scheduling\Models\ScheduleEntry;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class ScheduleChangeService
{
    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
        private readonly BusinessDayCalculator $businessDayCalculator,
        private readonly PenjadwalanSchedulingBridge $penjadwalanBridge,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public function submit(User $pj, array $payload, bool $forceMerge = false): ScheduleChange
    {
        return DB::transaction(function () use ($pj, $payload, $forceMerge): ScheduleChange {
            $assignment = $pj->approvedPjAssignment()
                ->with(['scheduleRequirement.academicPeriod', 'scheduleRequirement.studentClass'])
                ->first();

            if ($assignment === null) {
                throw new ScheduleChangeDomainException(
                    'Akun Anda belum memiliki penugasan PJ aktif.',
                    'pj_assignment_not_approved',
                    403,
                );
            }

            if ($assignment->scheduleRequirement === null) {
                throw new ScheduleChangeDomainException(
                    'Kelas Anda belum terhubung ke jadwal resmi untuk pengajuan perubahan.',
                    'official_schedule_unavailable',
                    422,
                );
            }

            $entry = ScheduleEntry::query()
                ->with([
                    'scheduleRun',
                    'requirement.course',
                    'requirement.lecturer',
                    'requirement.studentClass',
                    'requirement.academicPeriod',
                ])
                ->findOrFail((int) $payload['schedule_entry_id']);

            if ($entry->schedule_requirement_id !== $assignment->schedule_requirement_id) {
                throw new ScheduleChangeDomainException(
                    'Anda tidak memiliki izin mengubah jadwal kelas lain.',
                    'forbidden_schedule_entry',
                    403,
                );
            }

            if ($entry->scheduleRun?->status !== 'approved') {
                throw new ScheduleChangeDomainException(
                    'Jadwal ini bukan bagian dari jadwal resmi yang sedang aktif.',
                    'schedule_entry_not_active',
                    422,
                );
            }

            $changeType = (string) $payload['change_type'];
            $period = $entry->requirement->academicPeriod;
            $targetDate = null;

            if ($changeType === ScheduleChange::TYPE_TEMPORARY) {
                $targetDate = Carbon::parse((string) $payload['target_date'])->startOfDay();
                $targetDateString = $targetDate->toDateString();

                if ($targetDateString < now()->toDateString()) {
                    throw new ScheduleChangeDomainException(
                        'Tanggal pindah sementara tidak boleh di masa lalu.',
                        'target_date_in_past',
                        422,
                    );
                }

                if ($period !== null && (
                    $targetDateString < $period->start_date->toDateString()
                    || $targetDateString > $period->end_date->toDateString()
                )) {
                    throw new ScheduleChangeDomainException(
                        'Tanggal pindah sementara harus berada dalam rentang periode akademik aktif.',
                        'target_date_outside_period',
                        422,
                    );
                }

                $targetDayOfWeek = $targetDate->dayOfWeekIso;
                if ($targetDayOfWeek > 6) {
                    throw new ScheduleChangeDomainException(
                        'Perpindahan jadwal hanya dapat diajukan untuk hari Senin sampai Sabtu.',
                        'invalid_target_day',
                        422,
                    );
                }
            } else {
                $targetDayOfWeek = (int) $payload['target_day_of_week'];

                $hasPendingPermanent = ScheduleChange::query()
                    ->where('schedule_entry_id', $entry->id)
                    ->where('change_type', ScheduleChange::TYPE_PERMANENT)
                    ->where('status', ScheduleChange::STATUS_PENDING)
                    ->exists();

                if ($hasPendingPermanent) {
                    throw new ScheduleChangeDomainException(
                        'Masih ada pengajuan pindah permanen yang menunggu persetujuan untuk jadwal ini.',
                        'pending_permanent_change_exists',
                        422,
                    );
                }
            }

            [$startTime, $endTime, $timeInputMode] = $this->resolveTargetTimes($payload, $targetDayOfWeek, $entry);

            if ($changeType === ScheduleChange::TYPE_TEMPORARY && $targetDate !== null) {
                $targetDateString = $targetDate->toDateString();
                if ($targetDateString === now()->toDateString() && $startTime <= now()->format('H:i:s')) {
                    throw new ScheduleChangeDomainException(
                        'Jam mulai pindah sementara untuk hari ini sudah terlewat. Pilih jam yang lebih akhir atau tanggal lain.',
                        'target_time_in_past',
                        422,
                    );
                }

                $pendingTempChanges = ScheduleChange::query()
                    ->where('schedule_entry_id', $entry->id)
                    ->where('change_type', ScheduleChange::TYPE_TEMPORARY)
                    ->where('status', ScheduleChange::STATUS_PENDING)
                    ->where(function ($q): void {
                        $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
                    })
                    ->get(['id', 'target_date']);

                if ($pendingTempChanges->contains(fn (ScheduleChange $c): bool => $c->target_date?->toDateString() === $targetDateString)) {
                    throw new ScheduleChangeDomainException(
                        'Sudah ada pengajuan pindah sementara yang menunggu persetujuan untuk tanggal tersebut.',
                        'pending_temporary_date_exists',
                        422,
                    );
                }

                if ($pendingTempChanges->count() >= 2) {
                    throw new ScheduleChangeDomainException(
                        'Maksimal 2 pengajuan pindah sementara dapat menunggu persetujuan secara bersamaan untuk jadwal ini.',
                        'pending_temporary_limit_reached',
                        422,
                    );
                }
            }

            $room = Room::query()
                ->whereKey((int) $payload['target_room_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if (! $room->is_active || ! $room->is_bookable) {
                throw new ScheduleChangeDomainException(
                    'Ruangan tujuan sedang tidak tersedia untuk pengajuan jadwal.',
                    'room_unavailable',
                    422,
                );
            }

            $currentSlot = $this->availabilityService->resolveCurrentEffectiveSlot($entry);
            if (
                $currentSlot['room_id'] === $room->id
                && $currentSlot['day_of_week'] === $targetDayOfWeek
                && $currentSlot['start_time'] === $startTime
                && $currentSlot['end_time'] === $endTime
            ) {
                throw new ScheduleChangeDomainException(
                    'Jadwal tujuan sama dengan jadwal aktif saat ini. Pilih ruangan, hari, atau jam yang berbeda.',
                    'same_as_current_schedule',
                    422,
                );
            }

            $studentCount = (int) ($entry->requirement->studentClass?->student_count ?? 0);
            if ($room->capacity < $studentCount) {
                throw new ScheduleChangeDomainException(
                    "Kapasitas ruangan ({$room->capacity}) lebih kecil dari jumlah mahasiswa kelas ({$studentCount}).",
                    'room_capacity_exceeded',
                    422,
                );
            }

            $ignoreOwnEntryId = $changeType === ScheduleChange::TYPE_PERMANENT ? $entry->id : null;

            $conflictResult = $this->availabilityService->checkConflicts(
                room: $room,
                changeType: $changeType,
                targetDate: $targetDate,
                targetDayOfWeek: $targetDayOfWeek,
                startTime: $startTime,
                endTime: $endTime,
                ignoreScheduleEntryId: $ignoreOwnEntryId,
            );

            $isRequestingMerge = $forceMerge || ! empty($payload['request_merge']);
            $deadlineDays = SystemSetting::getApprovalDeadlineBusinessDays();
            $expiresAt = $this->businessDayCalculator->addBusinessDays(now(), $deadlineDays);
            if ($changeType === ScheduleChange::TYPE_TEMPORARY) {
                $expiresAt = $this->capTemporaryExpiry($expiresAt, $targetDate, $startTime);
            }

            if ($conflictResult['has_conflict']) {
                $mergeEval = $this->evaluateMergeCandidate(
                    room: $room,
                    guestEntry: $entry,
                    conflicts: $conflictResult['conflicts'],
                    startTime: $startTime,
                    endTime: $endTime,
                );

                if (! $isRequestingMerge) {
                    if ($mergeEval['eligible']) {
                        $host = $mergeEval['host_block'];

                        throw new ScheduleChangeDomainException(
                            'Slot ditempati kelas lain dengan mata kuliah dan dosen yang sama. Anda dapat mengajukan gabung kelas.',
                            'merge_available',
                            409,
                            [
                                'merge_candidate' => [
                                    'host_schedule_entry_id' => $host['schedule_entry_id'],
                                    'host_schedule_change_id' => $host['schedule_change_id'],
                                    'host_class_name' => $host['student_class']['name'] ?? null,
                                    'course_code' => $host['course']['code'] ?? null,
                                    'course_name' => $host['course']['name'] ?? null,
                                    'lecturer_name' => $host['lecturer']['name'] ?? null,
                                    'lecturer_nip' => $host['lecturer']['nip'] ?? null,
                                    'combined_student_count' => $mergeEval['combined_students'],
                                    'room_capacity' => $mergeEval['room_capacity'],
                                    'has_host_pj' => $mergeEval['host_pj_user_id'] !== null,
                                    'host_pj_name' => $mergeEval['host_pj_name'],
                                ],
                            ],
                        );
                    }

                    if ($mergeEval['reason'] === 'capacity_exceeded') {
                        throw new ScheduleChangeDomainException(
                            "Slot sudah terpakai dan kapasitas ruangan ({$mergeEval['room_capacity']}) tidak mencukupi untuk menggabungkan kelas ({$mergeEval['combined_students']} mahasiswa).",
                            'slot_already_taken',
                            409,
                            ['conflicts' => $conflictResult['conflicts']],
                        );
                    }

                    throw new ScheduleChangeDomainException(
                        'Slot baru saja diambil atau bertabrakan dengan jadwal lain.',
                        'slot_already_taken',
                        409,
                        ['conflicts' => $conflictResult['conflicts']],
                    );
                }

                if (! $mergeEval['eligible']) {
                    if ($mergeEval['reason'] === 'capacity_exceeded') {
                        throw new ScheduleChangeDomainException(
                            "Kapasitas ruangan ({$mergeEval['room_capacity']}) tidak mencukupi untuk menggabungkan kedua kelas ({$mergeEval['combined_students']} mahasiswa).",
                            'merge_capacity_exceeded',
                            422,
                            [
                                'combined_student_count' => $mergeEval['combined_students'],
                                'room_capacity' => $mergeEval['room_capacity'],
                            ],
                        );
                    }

                    throw new ScheduleChangeDomainException(
                        'Slot ini tidak memenuhi syarat penggabungan kelas (harus ruangan & jam sama persis, mata kuliah dan dosen sama).',
                        'merge_not_eligible',
                        422,
                    );
                }

                $host = $mergeEval['host_block'];

                $this->assertNoParticipantConflicts(
                    entry: $entry,
                    changeType: $changeType,
                    targetDate: $targetDate,
                    targetDayOfWeek: $targetDayOfWeek,
                    startTime: $startTime,
                    endTime: $endTime,
                    mergeTargetEntryId: (int) $host['schedule_entry_id'],
                );

                $duplicateMergeQuery = ScheduleChange::query()
                    ->where('schedule_entry_id', $entry->id)
                    ->where('target_room_id', $room->id)
                    ->where('target_day_of_week', $targetDayOfWeek)
                    ->where('target_start_time', $startTime)
                    ->where('target_end_time', $endTime)
                    ->where('is_merge_request', true)
                    ->where('status', ScheduleChange::STATUS_PENDING);

                if ($targetDate !== null) {
                    $duplicateMergeQuery->whereDate('target_date', $targetDate->toDateString());
                } else {
                    $duplicateMergeQuery->whereNull('target_date');
                }

                if ($duplicateMergeQuery->exists()) {
                    throw new ScheduleChangeDomainException(
                        'Pengajuan gabung kelas untuk slot ini sudah dikirim dan sedang menunggu persetujuan.',
                        'pending_merge_request_exists',
                        422,
                    );
                }

                $hostPjUserId = $mergeEval['host_pj_user_id'];
                $hostPjStatus = $hostPjUserId !== null
                    ? ScheduleChange::HOST_STATUS_PENDING
                    : ScheduleChange::HOST_STATUS_NOT_REQUIRED;

                $change = ScheduleChange::query()->create([
                    'schedule_entry_id' => $entry->id,
                    'schedule_requirement_id' => $entry->schedule_requirement_id,
                    'requested_by' => $pj->id,
                    'change_type' => $changeType,
                    'target_room_id' => $room->id,
                    'target_date' => $targetDate?->toDateString(),
                    'target_day_of_week' => $targetDayOfWeek,
                    'target_start_time' => $startTime,
                    'target_end_time' => $endTime,
                    'time_input_mode' => $timeInputMode,
                    'reason' => (string) ($payload['reason'] ?? ''),
                    'notes' => $payload['notes'] ?? null,
                    'status' => ScheduleChange::STATUS_PENDING,
                    'is_merge_request' => true,
                    'merge_target_entry_id' => $host['schedule_entry_id'],
                    'merge_target_change_id' => $host['schedule_change_id'],
                    'host_pj_user_id' => $hostPjUserId,
                    'host_pj_status' => $hostPjStatus,
                    'expires_at' => $expiresAt,
                ]);

                $loaded = $this->loadChangeRelations($change);

                if ($loaded->hostPj !== null) {
                    $this->notifyMergeEvent($loaded, $loaded->hostPj, 'requested', $loaded->reason);
                }

                return $loaded;
            }

            if ($isRequestingMerge) {
                throw new ScheduleChangeDomainException(
                    'Slot ini kosong, silakan ajukan pindah jadwal biasa tanpa gabung kelas.',
                    'merge_target_not_found',
                    422,
                );
            }

            $this->assertNoParticipantConflicts(
                entry: $entry,
                changeType: $changeType,
                targetDate: $targetDate,
                targetDayOfWeek: $targetDayOfWeek,
                startTime: $startTime,
                endTime: $endTime,
            );

            $change = ScheduleChange::query()->create([
                'schedule_entry_id' => $entry->id,
                'schedule_requirement_id' => $entry->schedule_requirement_id,
                'requested_by' => $pj->id,
                'change_type' => $changeType,
                'target_room_id' => $room->id,
                'target_date' => $targetDate?->toDateString(),
                'target_day_of_week' => $targetDayOfWeek,
                'target_start_time' => $startTime,
                'target_end_time' => $endTime,
                'time_input_mode' => $timeInputMode,
                'reason' => (string) ($payload['reason'] ?? ''),
                'notes' => $payload['notes'] ?? null,
                'status' => ScheduleChange::STATUS_PENDING,
                'is_merge_request' => false,
                'host_pj_status' => ScheduleChange::HOST_STATUS_NOT_REQUIRED,
                'expires_at' => $expiresAt,
            ]);

            return $this->loadChangeRelations($change);
        });
    }

    public function respondToMerge(
        User $hostPj,
        ScheduleChange $scheduleChange,
        string $decision,
        ?string $rejectionReason = null,
    ): ScheduleChange {
        $wasExpired = false;

        $result = DB::transaction(function () use ($hostPj, $scheduleChange, $decision, $rejectionReason, &$wasExpired): ?ScheduleChange {
            $lockedChange = ScheduleChange::query()
                ->whereKey($scheduleChange->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $lockedChange->is_merge_request || $lockedChange->host_pj_user_id !== $hostPj->id) {
                throw new ScheduleChangeDomainException(
                    'Anda tidak memiliki izin merespons pengajuan gabung kelas ini.',
                    'forbidden',
                    403,
                );
            }

            if (
                $lockedChange->status !== ScheduleChange::STATUS_PENDING
                || $lockedChange->host_pj_status !== ScheduleChange::HOST_STATUS_PENDING
            ) {
                throw new ScheduleChangeDomainException(
                    'Pengajuan gabung kelas ini sudah tidak menunggu respons PJ penghuni.',
                    'invalid_merge_state',
                    422,
                );
            }

            if ($lockedChange->expires_at !== null && $lockedChange->expires_at->isPast()) {
                $lockedChange->update([
                    'status' => ScheduleChange::STATUS_EXPIRED,
                ]);
                $wasExpired = true;

                return null;
            }

            if ($decision === ScheduleChange::HOST_STATUS_APPROVED) {
                $newExpiresAt = $this->businessDayCalculator->addBusinessDays(
                    now(),
                    SystemSetting::getApprovalDeadlineBusinessDays(),
                );
                if ($lockedChange->change_type === ScheduleChange::TYPE_TEMPORARY) {
                    $newExpiresAt = $this->capTemporaryExpiry(
                        $newExpiresAt,
                        $lockedChange->target_date,
                        $this->availabilityService->normalizeTime((string) $lockedChange->target_start_time),
                    );
                }

                $lockedChange->update([
                    'host_pj_status' => ScheduleChange::HOST_STATUS_APPROVED,
                    'host_pj_responded_at' => now(),
                    'host_pj_rejection_reason' => null,
                    'expires_at' => $newExpiresAt,
                    'midpoint_reminded_at' => null,
                ]);

                $loaded = $this->loadChangeRelations($lockedChange->fresh());
                if ($loaded->requester !== null) {
                    $this->notifyMergeEvent($loaded, $loaded->requester, 'host_approved', null);
                }

                return $loaded;
            }

            $lockedChange->update([
                'host_pj_status' => ScheduleChange::HOST_STATUS_REJECTED,
                'host_pj_responded_at' => now(),
                'host_pj_rejection_reason' => $rejectionReason,
                'status' => ScheduleChange::STATUS_REJECTED,
                'rejection_reason' => $rejectionReason,
            ]);

            $loaded = $this->loadChangeRelations($lockedChange->fresh());
            if ($loaded->requester !== null) {
                $this->notifyMergeEvent($loaded, $loaded->requester, 'host_rejected', $rejectionReason);
            }

            return $loaded;
        });

        if ($wasExpired || $result === null) {
            throw new ScheduleChangeDomainException(
                'Pengajuan gabung kelas telah kedaluwarsa.',
                'change_expired',
                422,
            );
        }

        return $result;
    }

    public function cancel(User $pj, ScheduleChange $scheduleChange): ScheduleChange
    {
        return DB::transaction(function () use ($pj, $scheduleChange): ScheduleChange {
            $lockedChange = ScheduleChange::query()
                ->whereKey($scheduleChange->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedChange->requested_by !== $pj->id) {
                throw new ScheduleChangeDomainException(
                    'Anda tidak memiliki izin membatalkan pengajuan milik pengguna lain.',
                    'forbidden',
                    403,
                );
            }

            if ($lockedChange->status !== ScheduleChange::STATUS_PENDING) {
                throw new ScheduleChangeDomainException(
                    'Hanya pengajuan berstatus menunggu yang dapat dibatalkan.',
                    'invalid_change_state',
                    422,
                );
            }

            $lockedChange->update([
                'status' => ScheduleChange::STATUS_CANCELLED,
            ]);

            return $this->loadChangeRelations($lockedChange->fresh());
        });
    }

    public function review(
        User $admin,
        ScheduleChange $scheduleChange,
        string $decision,
        ?string $rejectionReason = null,
    ): ScheduleChange {
        $wasExpired = false;

        $result = DB::transaction(function () use ($admin, $scheduleChange, $decision, $rejectionReason, &$wasExpired): ?ScheduleChange {
            $lockedChange = ScheduleChange::query()
                ->with(['scheduleRequirement.academicPeriod'])
                ->whereKey($scheduleChange->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedChange->status !== ScheduleChange::STATUS_PENDING) {
                throw new ScheduleChangeDomainException(
                    'Hanya pengajuan berstatus menunggu yang dapat ditinjau.',
                    'invalid_change_state',
                    422,
                );
            }

            $sessionHasPassed = $lockedChange->change_type === ScheduleChange::TYPE_TEMPORARY
                && $lockedChange->target_date !== null
                && Carbon::parse(
                    $lockedChange->target_date->toDateString().' '.$this->availabilityService->normalizeTime((string) $lockedChange->target_start_time),
                )->isPast();

            if ($sessionHasPassed || ($lockedChange->expires_at !== null && $lockedChange->expires_at->isPast())) {
                $lockedChange->update([
                    'status' => ScheduleChange::STATUS_EXPIRED,
                ]);
                $wasExpired = true;

                return null;
            }

            if ($lockedChange->is_merge_request && $lockedChange->host_pj_status === ScheduleChange::HOST_STATUS_PENDING) {
                throw new ScheduleChangeDomainException(
                    'Menunggu persetujuan PJ kelas penghuni terlebih dahulu.',
                    'waiting_host_pj_approval',
                    422,
                );
            }

            if ($decision === ScheduleChange::STATUS_APPROVED) {
                $room = Room::query()
                    ->whereKey($lockedChange->target_room_id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $ignoreOwnEntryId = $lockedChange->change_type === ScheduleChange::TYPE_PERMANENT
                    ? $lockedChange->schedule_entry_id
                    : null;

                $conflictResult = $this->availabilityService->checkConflicts(
                    room: $room,
                    changeType: $lockedChange->change_type,
                    targetDate: $lockedChange->target_date,
                    targetDayOfWeek: $lockedChange->target_day_of_week,
                    startTime: $lockedChange->target_start_time,
                    endTime: $lockedChange->target_end_time,
                    ignoreScheduleChangeId: $lockedChange->id,
                    ignoreScheduleEntryId: $ignoreOwnEntryId,
                );

                $lockedEntry = ScheduleEntry::query()
                    ->with(['requirement.course', 'requirement.lecturer', 'requirement.studentClass'])
                    ->findOrFail($lockedChange->schedule_entry_id);

                if ($lockedChange->is_merge_request) {
                    $mergeEval = $this->evaluateMergeCandidate(
                        room: $room,
                        guestEntry: $lockedEntry,
                        conflicts: $conflictResult['conflicts'],
                        startTime: $this->availabilityService->normalizeTime($lockedChange->target_start_time),
                        endTime: $this->availabilityService->normalizeTime($lockedChange->target_end_time),
                    );

                    if (! $mergeEval['eligible']) {
                        if ($mergeEval['reason'] === 'capacity_exceeded') {
                            throw new ScheduleChangeDomainException(
                                "Kapasitas ruangan ({$mergeEval['room_capacity']}) tidak mencukupi untuk menggabungkan kedua kelas ({$mergeEval['combined_students']} mahasiswa).",
                                'merge_capacity_exceeded',
                                422,
                            );
                        }

                        throw new ScheduleChangeDomainException(
                            'Slot kelas penghuni tidak lagi tersedia atau tidak memenuhi syarat penggabungan.',
                            'merge_target_unavailable',
                            409,
                        );
                    }
                } elseif ($conflictResult['has_conflict']) {
                    throw new ScheduleChangeDomainException(
                        'Slot tujuan baru saja diambil atau bertabrakan dengan jadwal lain.',
                        'slot_already_taken',
                        409,
                        ['conflicts' => $conflictResult['conflicts']],
                    );
                }

                $this->assertNoParticipantConflicts(
                    entry: $lockedEntry,
                    changeType: $lockedChange->change_type,
                    targetDate: $lockedChange->target_date,
                    targetDayOfWeek: $lockedChange->target_day_of_week,
                    startTime: $this->availabilityService->normalizeTime((string) $lockedChange->target_start_time),
                    endTime: $this->availabilityService->normalizeTime((string) $lockedChange->target_end_time),
                    ignoreScheduleChangeId: $lockedChange->id,
                    mergeTargetEntryId: $lockedChange->is_merge_request ? $lockedChange->merge_target_entry_id : null,
                );

                $updateData = [
                    'status' => ScheduleChange::STATUS_APPROVED,
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => now(),
                    'rejection_reason' => null,
                ];

                if ($lockedChange->change_type === ScheduleChange::TYPE_PERMANENT) {
                    $period = $lockedChange->scheduleRequirement?->academicPeriod;
                    $updateData['effective_from'] = now()->toDateString();
                    $updateData['effective_until'] = $period?->end_date?->toDateString();
                }

                $lockedChange->update($updateData);

                if ($lockedChange->change_type === ScheduleChange::TYPE_PERMANENT) {
                    $this->penjadwalanBridge->applyApprovedPermanentChange($lockedChange);
                }
            } else {
                $lockedChange->update([
                    'status' => ScheduleChange::STATUS_REJECTED,
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => now(),
                    'rejection_reason' => $rejectionReason,
                ]);
            }

            $loaded = $this->loadChangeRelations($lockedChange->fresh());

            if ($loaded->is_merge_request) {
                $event = $decision === ScheduleChange::STATUS_APPROVED ? 'admin_approved' : 'admin_rejected';
                if ($loaded->requester !== null) {
                    $this->notifyMergeEvent($loaded, $loaded->requester, $event, $loaded->rejection_reason);
                }
                if ($loaded->hostPj !== null && $loaded->host_pj_user_id !== $loaded->requested_by) {
                    $this->notifyMergeEvent($loaded, $loaded->hostPj, $event, $loaded->rejection_reason);
                }
            } else {
                $this->notifyRequesterStatus($loaded);
            }

            return $loaded;
        });

        if ($wasExpired || $result === null) {
            throw new ScheduleChangeDomainException(
                'Pengajuan telah kedaluwarsa dan tidak dapat ditinjau.',
                'change_expired',
                422,
            );
        }

        return $result;
    }

    public function loadChangeRelations(ScheduleChange $change): ScheduleChange
    {
        return $change->load([
            'requester.studyProgram',
            'reviewer:id,name',
            'hostPj:id,name,nim_nip',
            'targetRoom.building',
            'scheduleEntry.scheduleRun',
            'scheduleEntry.room.building',
            'scheduleEntry.timeSlot',
            'scheduleRequirement.academicPeriod',
            'scheduleRequirement.course.studyProgram',
            'scheduleRequirement.lecturer',
            'scheduleRequirement.studentClass',
            'mergeTargetEntry.requirement.course',
            'mergeTargetEntry.requirement.lecturer',
            'mergeTargetEntry.requirement.studentClass',
        ]);
    }

    /**
     * Evaluate whether a conflicting slot satisfies class merge requirements.
     *
     * @param  array<int, array<string, mixed>>  $conflicts
     * @return array<string, mixed>
     */
    private function evaluateMergeCandidate(
        Room $room,
        ScheduleEntry $guestEntry,
        array $conflicts,
        string $startTime,
        string $endTime,
    ): array {
        if (count($conflicts) !== 1) {
            return ['eligible' => false, 'reason' => 'not_eligible'];
        }

        $host = $conflicts[0];

        if (! in_array($host['slot_type'] ?? null, ['permanent', 'temporary', 'merged'], true)) {
            return ['eligible' => false, 'reason' => 'not_eligible'];
        }

        if (($host['start_time_full'] ?? null) !== $startTime || ($host['end_time_full'] ?? null) !== $endTime) {
            return ['eligible' => false, 'reason' => 'not_eligible'];
        }

        $guestReq = $guestEntry->requirement;
        if ($guestReq === null) {
            return ['eligible' => false, 'reason' => 'not_eligible'];
        }

        if (
            ($host['course']['id'] ?? null) !== $guestReq->course_id
            || ($host['lecturer']['id'] ?? null) !== $guestReq->lecturer_id
        ) {
            return ['eligible' => false, 'reason' => 'not_eligible'];
        }

        if (($host['schedule_requirement_id'] ?? null) === $guestReq->id) {
            return ['eligible' => false, 'reason' => 'not_eligible'];
        }

        foreach ($host['merged_classes'] ?? [] as $mergedItem) {
            if (($mergedItem['student_class']['id'] ?? null) === $guestReq->student_class_id) {
                return ['eligible' => false, 'reason' => 'not_eligible'];
            }
        }

        $combinedStudents = (int) ($host['total_student_count'] ?? 0) + (int) ($guestReq->studentClass?->student_count ?? 0);
        if ($room->capacity < $combinedStudents) {
            return [
                'eligible' => false,
                'reason' => 'capacity_exceeded',
                'combined_students' => $combinedStudents,
                'room_capacity' => $room->capacity,
            ];
        }

        $hostAssignment = PjAssignment::query()
            ->with('user:id,name')
            ->where('schedule_requirement_id', $host['schedule_requirement_id'])
            ->where('status', PjAssignment::STATUS_APPROVED)
            ->whereHas('user')
            ->first();

        return [
            'eligible' => true,
            'host_block' => $host,
            'host_pj_user_id' => $hostAssignment?->user_id,
            'host_pj_name' => $hostAssignment?->user?->name,
            'combined_students' => $combinedStudents,
            'room_capacity' => $room->capacity,
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array{0: string, 1: string, 2: string}
     */
    private function resolveTargetTimes(array $payload, int $targetDayOfWeek, ScheduleEntry $entry): array
    {
        $requiredSks = max(1, (int) ($entry->duration_slots ?: $entry->requirement?->course?->sks ?: 1));
        $durasiSks = (int) (PengaturanWaktu::query()->value('durasi_sks') ?? 50);
        $minutesPerSks = ($durasiSks >= 15 && $durasiSks <= 120) ? $durasiSks : 50;
        $requiredMinutes = $requiredSks * $minutesPerSks;

        $rawSlotIds = $payload['time_slot_ids'] ?? null;

        if (is_array($rawSlotIds) && $rawSlotIds !== []) {
            $slotIds = array_values(array_unique(array_map('intval', $rawSlotIds)));
            if (count($slotIds) !== count($rawSlotIds)) {
                throw new ScheduleChangeDomainException(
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
                throw new ScheduleChangeDomainException(
                    'Sebagian blok waktu tidak ditemukan.',
                    'invalid_time_slots',
                    422,
                );
            }

            foreach ($slots as $index => $slot) {
                if (! $slot->is_active || $slot->day_of_week !== $targetDayOfWeek) {
                    throw new ScheduleChangeDomainException(
                        'Blok waktu harus aktif dan sesuai hari tujuan.',
                        'invalid_time_slots',
                        422,
                    );
                }

                if ($index > 0 && $slot->slot_order !== ($slots[$index - 1]->slot_order + 1)) {
                    $prevOrder = $slots[$index - 1]->slot_order;
                    $skippedSlots = TimeSlot::query()
                        ->where('day_of_week', $targetDayOfWeek)
                        ->where('is_active', true)
                        ->where('slot_order', '>', $prevOrder)
                        ->where('slot_order', '<', $slot->slot_order)
                        ->get();

                    $allSkippedAreBreak = $skippedSlots->count() === ($slot->slot_order - $prevOrder - 1)
                        && $skippedSlots->isNotEmpty()
                        && $skippedSlots->every(fn (TimeSlot $s): bool => (bool) $s->is_break);

                    if (! $allSkippedAreBreak) {
                        throw new ScheduleChangeDomainException(
                            'Blok waktu yang dipilih harus berurutan tanpa celah.',
                            'invalid_time_slots',
                            422,
                        );
                    }
                }
            }

            $nonBreakCount = $slots->filter(fn (TimeSlot $slot): bool => ! $slot->is_break)->count();
            if ($nonBreakCount !== $requiredSks) {
                throw new ScheduleChangeDomainException(
                    "Durasi pindah jadwal harus tepat {$requiredSks} SKS ({$requiredMinutes} menit / {$requiredSks} blok waktu; 1 SKS = {$minutesPerSks} menit), bukan {$nonBreakCount} blok.",
                    'invalid_sks_duration',
                    422,
                );
            }

            $startTime = $this->availabilityService->normalizeTime((string) $slots->first()->start_time);
            $endTime = $this->availabilityService->normalizeTime((string) $slots->last()->end_time);

            if ($startTime < '07:00:00' || $endTime > '18:00:00') {
                throw new ScheduleChangeDomainException(
                    'Rentang jam perubahan jadwal PJ harus antara 07:00 hingga 18:00.',
                    'invalid_time_range',
                    422,
                );
            }

            return [$startTime, $endTime, ScheduleChange::MODE_SLOT];
        }

        $startTime = $this->availabilityService->normalizeTime((string) $payload['target_start_time']);
        $endTime = $this->availabilityService->normalizeTime((string) $payload['target_end_time']);
        $mode = (string) ($payload['time_input_mode'] ?? ScheduleChange::MODE_MANUAL);
        $skipBreak = (bool) ($payload['skip_break'] ?? false);

        if ($startTime >= $endTime) {
            throw new ScheduleChangeDomainException(
                'Jam selesai harus lebih besar dari jam mulai.',
                'invalid_time_range',
                422,
            );
        }

        if ($startTime < '07:00:00' || $endTime > '18:00:00') {
            throw new ScheduleChangeDomainException(
                'Rentang jam perubahan jadwal PJ harus antara 07:00 hingga 18:00.',
                'invalid_time_range',
                422,
            );
        }

        $startMin = TimeSlotCalculator::timeToMinutes(substr($startTime, 0, 5));
        $endMin = TimeSlotCalculator::timeToMinutes(substr($endTime, 0, 5));
        $durationMinutes = $endMin - $startMin;
        $breakOverlapMinutes = $this->calculateBreakOverlapMinutes($targetDayOfWeek, $startMin, $endMin);
        $effectiveMinutes = ($skipBreak && $breakOverlapMinutes > 0)
            ? max(0, $durationMinutes - $breakOverlapMinutes)
            : $durationMinutes;

        if ($effectiveMinutes !== $requiredMinutes) {
            throw new ScheduleChangeDomainException(
                "Durasi pindah jadwal harus tepat {$requiredSks} SKS ({$requiredMinutes} menit; 1 SKS = {$minutesPerSks} menit), bukan {$effectiveMinutes} menit.",
                'invalid_sks_duration',
                422,
            );
        }

        return [$startTime, $endTime, $mode];
    }

    private function capTemporaryExpiry(Carbon $expiresAt, ?CarbonInterface $targetDate, string $startTime): Carbon
    {
        if ($targetDate === null) {
            return $expiresAt;
        }

        $sessionStart = Carbon::parse($targetDate->toDateString().' '.$startTime);

        return $expiresAt->gt($sessionStart) ? $sessionStart : $expiresAt;
    }

    private function assertNoParticipantConflicts(
        ScheduleEntry $entry,
        string $changeType,
        ?CarbonInterface $targetDate,
        int $targetDayOfWeek,
        string $startTime,
        string $endTime,
        ?int $ignoreScheduleChangeId = null,
        ?int $mergeTargetEntryId = null,
    ): void {
        $result = $this->availabilityService->checkParticipantConflicts(
            entry: $entry,
            changeType: $changeType,
            targetDate: $targetDate,
            targetDayOfWeek: $targetDayOfWeek,
            startTime: $startTime,
            endTime: $endTime,
            ignoreScheduleChangeId: $ignoreScheduleChangeId,
            mergeTargetEntryId: $mergeTargetEntryId,
        );

        if ($result['class_conflict'] !== null) {
            $c = $result['class_conflict'];
            throw new ScheduleChangeDomainException(
                "Kelas {$c['class_name']} sudah memiliki jadwal {$c['course_code']} — {$c['course_name']} pada jam {$c['time_range']} di ruang {$c['room_code']}.",
                'class_schedule_conflict',
                409,
                ['conflict' => $c],
            );
        }

        if ($result['lecturer_conflict'] !== null) {
            $c = $result['lecturer_conflict'];
            throw new ScheduleChangeDomainException(
                "Dosen pengampu sedang mengajar {$c['course_code']} (Kelas {$c['class_name']}) pada jam {$c['time_range']} di ruang {$c['room_code']}.",
                'lecturer_schedule_conflict',
                409,
                ['conflict' => $c],
            );
        }
    }

    private function calculateBreakOverlapMinutes(int $dayOfWeek, int $startMin, int $endMin): int
    {
        $breakSlots = TimeSlot::query()
            ->where('day_of_week', $dayOfWeek)
            ->where('is_active', true)
            ->where('is_break', true)
            ->get(['start_time', 'end_time']);

        if ($breakSlots->isEmpty()) {
            $settings = PengaturanWaktu::query()->first();
            $bStartStr = $dayOfWeek === 5
                ? ($settings?->istirahat_mulai_jumat ?? '12:00')
                : ($settings?->istirahat_mulai ?? '12:00');
            $bEndStr = $dayOfWeek === 5
                ? ($settings?->mulai_siang_jumat ?? '13:00')
                : ($settings?->istirahat_selesai ?? '13:00');

            $bStart = TimeSlotCalculator::timeToMinutes(substr((string) $bStartStr, 0, 5));
            $bEnd = TimeSlotCalculator::timeToMinutes(substr((string) $bEndStr, 0, 5));

            return max(0, min($endMin, $bEnd) - max($startMin, $bStart));
        }

        $total = 0;
        foreach ($breakSlots as $slot) {
            $bStart = TimeSlotCalculator::timeToMinutes(substr((string) $slot->start_time, 0, 5));
            $bEnd = TimeSlotCalculator::timeToMinutes(substr((string) $slot->end_time, 0, 5));
            $total += max(0, min($endMin, $bEnd) - max($startMin, $bStart));
        }

        return $total;
    }

    private function notifyRequesterStatus(ScheduleChange $change): void
    {
        $requester = $change->requester;
        $requirement = $change->scheduleRequirement;
        $course = $requirement?->course;
        $studentClass = $requirement?->studentClass;
        $room = $change->targetRoom;

        if ($requester === null || $course === null || $studentClass === null || $room === null) {
            return;
        }

        $typeLabel = $change->change_type === ScheduleChange::TYPE_TEMPORARY ? 'pindah sementara' : 'pindah permanen';
        $statusLabel = match ($change->status) {
            ScheduleChange::STATUS_APPROVED => 'disetujui',
            ScheduleChange::STATUS_REJECTED => 'ditolak',
            default => $change->status,
        };

        $roomCode = $room->short_code ?? $room->code;
        $title = "Pengajuan {$typeLabel} {$course->code} (Kelas {$studentClass->name}) ke {$roomCode} {$statusLabel}.";

        $requester->notify(new ScheduleChangeStatusNotification(
            scheduleChangeId: $change->id,
            changeType: $change->change_type,
            status: $change->status,
            courseCode: $course->code,
            courseName: $course->name,
            className: $studentClass->name,
            targetRoomCode: $roomCode,
            targetDate: $change->target_date?->toDateString(),
            targetDayOfWeek: $change->target_day_of_week,
            targetStartTime: $this->availabilityService->formatShortTime($change->target_start_time),
            targetEndTime: $this->availabilityService->formatShortTime($change->target_end_time),
            rejectionReason: $change->rejection_reason,
            title: $title,
        ));
    }

    private function notifyMergeEvent(
        ScheduleChange $change,
        User $recipient,
        string $event,
        ?string $reason,
    ): void {
        $course = $change->scheduleRequirement?->course;
        $guestClass = $change->scheduleRequirement?->studentClass;
        $hostClass = $change->mergeTargetEntry?->requirement?->studentClass;
        $room = $change->targetRoom;

        if ($course === null || $guestClass === null || $room === null) {
            return;
        }

        $roomCode = $room->short_code ?? $room->code;
        $hostClassName = $hostClass?->name ?? '-';

        $title = match ($event) {
            'requested' => "Kelas {$guestClass->name} mengajukan gabung kelas {$course->code} ke ruangan {$roomCode} bersama kelas {$hostClassName}.",
            'host_approved' => "PJ kelas {$hostClassName} menyetujui pengajuan gabung kelas {$course->code} ({$guestClass->name}); menunggu persetujuan admin.",
            'host_rejected' => "PJ kelas {$hostClassName} menolak pengajuan gabung kelas {$course->code} ({$guestClass->name}).",
            'admin_approved' => "Admin menyetujui penggabungan kelas {$course->code} ({$guestClass->name} & {$hostClassName}) di {$roomCode}.",
            'admin_rejected' => "Admin menolak penggabungan kelas {$course->code} ({$guestClass->name} & {$hostClassName}) di {$roomCode}.",
            default => "Pembaruan status penggabungan kelas {$course->code} ({$guestClass->name}).",
        };

        $recipient->notify(new MergeRequestNotification(
            scheduleChangeId: $change->id,
            event: $event,
            changeType: $change->change_type,
            courseCode: $course->code,
            courseName: $course->name,
            guestClassName: $guestClass->name,
            hostClassName: $hostClassName,
            targetRoomCode: $roomCode,
            targetDate: $change->target_date?->toDateString(),
            targetDayOfWeek: $change->target_day_of_week,
            targetStartTime: $this->availabilityService->formatShortTime($change->target_start_time),
            targetEndTime: $this->availabilityService->formatShortTime($change->target_end_time),
            reason: $reason,
            title: $title,
        ));
    }
}
