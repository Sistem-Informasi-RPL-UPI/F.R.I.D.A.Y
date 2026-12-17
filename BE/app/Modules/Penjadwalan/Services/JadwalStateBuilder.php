<?php

namespace App\Modules\Penjadwalan\Services;

use App\Modules\Dosen\Models\Dosen;
use App\Modules\Dosen\Models\KetersediaanDosen;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use Illuminate\Support\Collection;

final class JadwalStateBuilder
{
    /**
     * @return array<string, mixed>
     */
    public function formatPengaturanWaktu(PengaturanWaktu $s): array
    {
        $slotsByDay = [];
        foreach (TimeSlotCalculator::DAYS as $day) {
            $slotsByDay[$day] = TimeSlotCalculator::buildDaySlots($day, $s);
        }

        return [
            'durasiSks' => (int) $s->durasi_sks,
            'mulaiPagi' => $s->mulai_pagi,
            'istirahat' => (int) $s->istirahat,
            'istirahatMulai' => $s->istirahat_mulai,
            'istirahatSelesai' => $s->istirahat_selesai,
            'mulaiPagiJumat' => $s->mulai_pagi_jumat,
            'istirahatMulaiJumat' => $s->istirahat_mulai_jumat,
            'mulaiSiangJumat' => $s->mulai_siang_jumat,
            'slotsByDay' => $slotsByDay,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function buildJadwalState(): array
    {
        Ruangan::ensureSeeded();
        $settings = PengaturanWaktu::current();
        $rooms = Ruangan::query()->orderBy('urutan')->get();
        $roomsById = $rooms->keyBy('id');
        $lecturers = Dosen::query()->with('ketersediaan')->orderBy('kode')->get()->keyBy('kode');

        $formattedDosen = $lecturers->values()->map(function (Dosen $dosen): array {
            $k = $dosen->ketersediaan;

            return [
                'kode' => $dosen->kode,
                'nama' => $dosen->nama,
                'status' => $dosen->status,
                'ketersediaan' => [
                    'kodeDosen' => $dosen->kode,
                    'hari' => $k?->hari ?? KetersediaanDosen::DEFAULT_DAYS,
                    'startTime' => $k?->start_time ?? KetersediaanDosen::DEFAULT_START_TIME,
                    'endTime' => $k?->end_time ?? KetersediaanDosen::DEFAULT_END_TIME,
                    'jamPerHari' => $k?->jam_per_hari,
                    'isCustom' => (bool) ($k?->is_custom ?? false),
                ],
            ];
        })->all();

        $courses = MataKuliah::query()
            ->with('segments')
            ->where('status_antrean', 'ready')
            ->orderBy('prodi')
            ->orderBy('semester')
            ->orderBy('kode')
            ->orderBy('kelas')
            ->get();

        $formattedCourses = $courses->map(
            fn (MataKuliah $mk): array => TimeSlotCalculator::formatCourse(
                $mk, $lecturers, $roomsById, $settings, includePjmkToken: request()->user()?->isAdmin() === true,
            )
        )->values();

        $scheduledCourses = $formattedCourses->filter(fn (array $c): bool => count($c['segments']) > 0)->values();
        $parkedCourses = $formattedCourses->filter(fn (array $c): bool => count($c['segments']) === 0)->values();

        $matrixCells = [];
        foreach ($scheduledCourses as $course) {
            foreach ($course['segments'] as $seg) {
                $posKey = (int) $seg['pos'] === 0 ? 'BREAK' : $seg['pos'];
                $key = "{$seg['day']}|{$seg['room']}|{$posKey}";
                $matrixCells[$key] = [
                    'courseId' => $course['id'],
                    'segmenKe' => $seg['segmenKe'],
                    'badgeLabel' => $seg['badgeLabel'],
                    'includeBreak' => (bool) ($seg['includeBreak'] ?? false),
                    'isSplit' => $course['isSplit'],
                    'prodi' => $course['prodi'],
                    'kode' => $course['kode'],
                    'nama' => $course['nama'],
                    'sks' => $course['sks'],
                    'sksDisplay' => $course['sksDisplay'],
                    'semester' => $course['semester'],
                    'kelas' => $course['kelas'],
                    'kodeDosen1' => $course['kodeDosen1'],
                    'kodeDosen2' => $course['kodeDosen2'],
                    'dosen1' => $course['dosen1'],
                    'dosen2' => $course['dosen2'],
                    'day' => $seg['day'],
                    'room' => $seg['room'],
                    'roomKode' => $seg['roomKode'],
                    'pos' => $seg['pos'],
                    'len' => $seg['len'],
                    'timeDisplay' => $seg['timeDisplay'],
                ];
            }
        }

        $temporaryChanges = $this->buildTemporaryChangeOverlays($rooms, $settings);
        $roomLoans = $this->buildRoomLoanOverlays($rooms, $settings);

        return [
            'rooms' => $rooms->all(),
            'dosen' => $formattedDosen,
            'pengaturanWaktu' => $this->formatPengaturanWaktu($settings),
            'courses' => $formattedCourses->all(),
            'scheduled_courses' => $scheduledCourses->all(),
            'parked_courses' => $parkedCourses->all(),
            'matrix_cells' => $matrixCells,
            'temporaryChanges' => $temporaryChanges,
            'roomLoans' => $roomLoans,
            'last_audit' => $settings->last_audit,
        ];
    }

    /**
     * Build active temporary PJ moves, pending PJ schedule changes (temporary & permanent),
     * and active/pending Ormawa room loans for Peta Jadwal Admin.
     *
     * @param  Collection<int, Ruangan>  $rooms
     * @return list<array<string, mixed>>
     */
    private function buildTemporaryChangeOverlays(Collection $rooms, PengaturanWaktu $settings): array
    {
        $today = now('Asia/Jakarta')->toDateString();
        $roomsByCode = $rooms->keyBy(fn (Ruangan $r): string => mb_strtoupper(trim((string) $r->kode)));
        $overlays = [];

        // 1. PJ ScheduleChanges: approved temporary (>= today) + pending temporary (>= today) + pending permanent
        $changes = ScheduleChange::query()
            ->with([
                'targetRoom',
                'scheduleRequirement.course.studyProgram',
                'scheduleRequirement.studentClass',
                'scheduleRequirement.lecturer',
                'requester:id,name',
            ])
            ->where(function ($q) use ($today): void {
                $q->where(function ($approvedTemp) use ($today): void {
                    $approvedTemp->where('change_type', ScheduleChange::TYPE_TEMPORARY)
                        ->where('status', ScheduleChange::STATUS_APPROVED)
                        ->whereDate('target_date', '>=', $today);
                })->orWhere(function ($pendingQuery) use ($today): void {
                    $pendingQuery->where('status', ScheduleChange::STATUS_PENDING)
                        ->where(function ($expQuery): void {
                            $expQuery->whereNull('expires_at')
                                ->orWhere('expires_at', '>', now());
                        })
                        ->where(function ($dateOrPerm) use ($today): void {
                            $dateOrPerm->where('change_type', ScheduleChange::TYPE_PERMANENT)
                                ->orWhereDate('target_date', '>=', $today);
                        });
                });
            })
            ->orderBy('target_date')
            ->orderBy('target_start_time')
            ->get();

        $mkIds = $changes
            ->map(function (ScheduleChange $change): ?int {
                $notes = $change->scheduleRequirement?->notes;
                if (is_string($notes) && str_starts_with($notes, 'penjadwalan_mk:')) {
                    $id = (int) substr($notes, strlen('penjadwalan_mk:'));

                    return $id > 0 ? $id : null;
                }

                return null;
            })
            ->filter()
            ->unique()
            ->values()
            ->all();

        $mkById = $mkIds !== []
            ? MataKuliah::query()->whereKey($mkIds)->get()->keyBy('id')
            : collect();

        foreach ($changes as $change) {
            $dayName = TimeSlotCalculator::DAY_MAP[(int) $change->target_day_of_week] ?? null;
            if ($dayName === null || ! in_array($dayName, TimeSlotCalculator::DAYS, true)) {
                continue;
            }

            $matchedRuangan = $this->matchRoomToRuangan($change->targetRoom, $roomsByCode);
            if ($matchedRuangan === null) {
                continue;
            }

            $startShort = substr((string) $change->target_start_time, 0, 5);
            $endShort = substr((string) $change->target_end_time, 0, 5);
            $mapped = $this->mapTimeRangeToSlots($dayName, $startShort, $endShort, $settings);
            if ($mapped === null) {
                continue;
            }

            $req = $change->scheduleRequirement;
            $notes = $req?->notes;
            $mkId = (is_string($notes) && str_starts_with($notes, 'penjadwalan_mk:'))
                ? (int) substr($notes, strlen('penjadwalan_mk:'))
                : 0;
            /** @var MataKuliah|null $mk */
            $mk = $mkId > 0 ? $mkById->get($mkId) : null;

            $courseCode = $mk?->kode ?? $req?->course?->code ?? '-';
            $courseName = $mk?->nama ?? $req?->course?->name ?? 'Mata Kuliah';
            $prodi = $mk?->prodi ?? $req?->course?->studyProgram?->code ?? 'RPL';
            $semester = $mk?->semester ?? '1';
            $kelas = $mk?->kelas ?? $req?->studentClass?->name ?? 'A';
            $lecturerName = $req?->lecturer?->name ?? ($mk?->kode_dosen_1 ?? '-');
            $requesterName = $change->requester?->name ?? 'PJ Kelas';
            $isPending = $change->status === ScheduleChange::STATUS_PENDING;
            $isPermanent = $change->change_type === ScheduleChange::TYPE_PERMANENT;

            $overlays[] = [
                'id' => $change->id,
                'day' => $dayName,
                'room' => $matchedRuangan->id,
                'pos' => $mapped['pos'],
                'len' => $mapped['len'],
                'includeBreak' => $mapped['includeBreak'],
                'targetDate' => $change->target_date?->toDateString() ?? '',
                'courseCode' => $courseCode,
                'courseName' => $courseName,
                'prodi' => $prodi,
                'semester' => $semester,
                'kelas' => $kelas,
                'lecturerName' => $lecturerName,
                'requesterName' => $requesterName,
                'timeDisplay' => "{$startShort} - {$endShort}",
                'roomKode' => $matchedRuangan->kode,
                'reason' => $change->reason,
                'bookingKind' => $isPending
                    ? ($isPermanent ? 'pj_permanent_pending' : 'pj_pending')
                    : 'temporary_approved',
                'bookedBy' => "{$requesterName} ({$courseCode} • {$kelas})",
                'statusLabel' => $isPending
                    ? ($isPermanent ? 'Menunggu ACC (Permanen)' : 'Menunggu ACC (Sementara)')
                    : 'Pindah Sementara',
                'eventName' => null,
            ];
        }

        return $overlays;
    }

    /**
     * Build active organization/student room-loan overlays for Peta Jadwal Admin.
     *
     * @param  Collection<int, Ruangan>  $rooms
     * @return list<array<string, mixed>>
     */
    private function buildRoomLoanOverlays(Collection $rooms, PengaturanWaktu $settings): array
    {
        $today = now('Asia/Jakarta')->toDateString();
        $loans = RoomLoan::query()
            ->with(['room', 'extraDates', 'user:id,name'])
            ->whereNotNull('room_id')
            ->whereIn('status', RoomLoanStatus::blockingValues())
            ->orderBy('booking_date')
            ->orderBy('start_time')
            ->get();

        if ($loans->isEmpty()) {
            return [];
        }

        $roomsByCode = $rooms->keyBy(fn (Ruangan $r): string => mb_strtoupper(trim((string) $r->kode)));
        $overlays = [];

        foreach ($loans as $loan) {
            $matchedRuangan = $this->matchRoomToRuangan($loan->room, $roomsByCode);
            if ($matchedRuangan === null) {
                continue;
            }

            $startShort = substr((string) $loan->start_time, 0, 5);
            $endShort = substr((string) $loan->end_time, 0, 5);
            if ($startShort === '' || $endShort === '') {
                continue;
            }

            $dates = collect([$loan->booking_date])
                ->merge($loan->extraDates->pluck('booking_date'))
                ->filter()
                ->unique(fn ($d): string => $d->toDateString())
                ->values();

            foreach ($dates as $dateObj) {
                $dateStr = $dateObj->toDateString();
                if ($dateStr < $today) {
                    continue;
                }

                $dayName = TimeSlotCalculator::DAY_MAP[$dateObj->dayOfWeekIso] ?? null;
                if ($dayName === null || ! in_array($dayName, TimeSlotCalculator::DAYS, true)) {
                    continue;
                }

                $mapped = $this->mapTimeRangeToSlots($dayName, $startShort, $endShort, $settings);
                if ($mapped === null) {
                    continue;
                }

                $overlays[] = [
                    'id' => "loan-{$loan->id}-{$dateStr}",
                    'loanId' => (int) $loan->id,
                    'day' => $dayName,
                    'room' => $matchedRuangan->id,
                    'roomKode' => $matchedRuangan->kode,
                    'pos' => $mapped['pos'],
                    'len' => $mapped['len'],
                    'includeBreak' => $mapped['includeBreak'],
                    'bookingDate' => $dateStr,
                    'eventName' => (string) $loan->event_name,
                    'organizationName' => (string) ($loan->organization_name ?: ($loan->user?->name ?? 'Organisasi')),
                    'picName' => (string) ($loan->pic_name ?: ($loan->user?->name ?? '-')),
                    'status' => (string) $loan->status,
                    'timeDisplay' => "{$startShort} - {$endShort}",
                ];
            }
        }

        return $overlays;
    }

    /**
     * @param  Collection<string, Ruangan>  $roomsByCode
     */
    private function matchRoomToRuangan(?Room $room, Collection $roomsByCode): ?Ruangan
    {
        if ($room === null) {
            return null;
        }

        foreach ([$room->short_code, $room->code] as $rawCode) {
            if (! is_string($rawCode)) {
                continue;
            }
            $upper = mb_strtoupper(trim($rawCode));
            if ($upper === '') {
                continue;
            }
            $candidates = [$upper];
            if (preg_match('/^([A-Z])\.0?(\d+)\.(\d+)$/', $upper, $m) === 1) {
                $candidates[] = "{$m[1]}{$m[2]}.{$m[3]}";
            } elseif (preg_match('/^20\.4([A-Z])\.0?(\d+)\.(\d+)$/', $upper, $m) === 1) {
                $candidates[] = "{$m[1]}{$m[2]}.{$m[3]}";
            }
            foreach ($candidates as $cand) {
                if ($roomsByCode->has($cand)) {
                    return $roomsByCode->get($cand);
                }
            }
        }

        return null;
    }

    /**
     * @return array{pos: int, len: int, includeBreak: bool}|null
     */
    private function mapTimeRangeToSlots(
        string $dayName,
        string $startShort,
        string $endShort,
        PengaturanWaktu $settings,
    ): ?array {
        $startMin = TimeSlotCalculator::timeToMinutes($startShort);
        $endMin = TimeSlotCalculator::timeToMinutes($endShort);

        $daySlots = TimeSlotCalculator::buildDaySlots($dayName, $settings);
        $overlapping = array_values(array_filter(
            $daySlots,
            fn (array $slot): bool => TimeSlotCalculator::timeToMinutes((string) $slot['startTime']) < $endMin
                && TimeSlotCalculator::timeToMinutes((string) $slot['endTime']) > $startMin,
        ));
        $nonBreak = array_values(array_filter(
            $overlapping,
            fn (array $slot): bool => ! $slot['isBreak'] && $slot['pos'] !== null,
        ));
        $breakSlots = array_values(array_filter(
            $overlapping,
            fn (array $slot): bool => (bool) $slot['isBreak'],
        ));

        if ($nonBreak === [] && $overlapping === []) {
            return null;
        }

        $firstSlot = $overlapping[0] ?? $nonBreak[0];
        $pos = ! empty($firstSlot['isBreak']) ? 0 : (int) ($nonBreak[0]['pos'] ?? 1);
        $includeBreak = count($breakSlots) > 0;
        $len = $includeBreak ? max(1, count($overlapping)) : max(1, count($nonBreak));

        return [
            'pos' => $pos,
            'len' => $len,
            'includeBreak' => $includeBreak,
        ];
    }
}
