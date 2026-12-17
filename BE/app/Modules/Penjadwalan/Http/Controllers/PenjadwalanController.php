<?php

namespace App\Modules\Penjadwalan\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\Dosen\Models\KetersediaanDosen;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\MataKuliah\Services\CourseNormalizer;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Penjadwalan\Services\PenjadwalanSchedulingBridge;
use App\Modules\Penjadwalan\Services\PrdScheduleEngine;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\Scheduling\Models\ScheduleEntry;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PenjadwalanController extends Controller
{
    public function __construct(
        private readonly PrdScheduleEngine $engine,
        private readonly PenjadwalanSchedulingBridge $bridge,
    ) {}

    public function showJadwal(): JsonResponse
    {
        return response()->json([
            'data' => $this->buildJadwalState(),
        ]);
    }

    public function showPublicJadwal(): JsonResponse
    {
        $state = $this->buildJadwalState();

        return response()->json([
            'data' => [
                'rooms' => $state['rooms'],
                'pengaturanWaktu' => $state['pengaturanWaktu'],
                'courses' => $state['scheduled_courses'],
                'temporaryChanges' => $state['temporaryChanges'],
                'roomLoans' => $state['roomLoans'],
            ],
        ]);
    }

    public function sync(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'courses' => ['present', 'array'],
            'dosen' => ['nullable', 'array'],
            'pengaturanWaktu' => ['nullable', 'array'],
            'lastAudit' => ['nullable', 'array'],
        ]);

        DB::transaction(function () use ($request, $validated): void {
            Ruangan::ensureSeeded();

            $settings = PengaturanWaktu::current();
            $pw = $validated['pengaturanWaktu'] ?? null;
            if (is_array($pw)) {
                $durasiSks = max(15, min(120, (int) ($pw['durasiSks'] ?? $settings->durasi_sks)));
                $istirahat = max(15, min(240, (int) ($pw['istirahat'] ?? $settings->istirahat)));
                $settingsUpdate = [
                    'durasi_sks' => $durasiSks,
                    'mulai_pagi' => mb_substr(trim((string) ($pw['mulaiPagi'] ?? $settings->mulai_pagi)) ?: $settings->mulai_pagi, 0, 8),
                    'istirahat' => $istirahat,
                    'istirahat_mulai' => array_key_exists('istirahatMulai', $pw)
                        ? ($pw['istirahatMulai'] !== null ? mb_substr(trim((string) $pw['istirahatMulai']), 0, 8) : null)
                        : $settings->istirahat_mulai,
                    'istirahat_selesai' => array_key_exists('istirahatSelesai', $pw)
                        ? ($pw['istirahatSelesai'] !== null ? mb_substr(trim((string) $pw['istirahatSelesai']), 0, 8) : null)
                        : $settings->istirahat_selesai,
                    'mulai_pagi_jumat' => mb_substr(trim((string) ($pw['mulaiPagiJumat'] ?? $settings->mulai_pagi_jumat)) ?: $settings->mulai_pagi_jumat, 0, 8),
                    'istirahat_mulai_jumat' => array_key_exists('istirahatMulaiJumat', $pw)
                        ? ($pw['istirahatMulaiJumat'] !== null ? mb_substr(trim((string) $pw['istirahatMulaiJumat']), 0, 8) : null)
                        : $settings->istirahat_mulai_jumat,
                    'mulai_siang_jumat' => mb_substr(trim((string) ($pw['mulaiSiangJumat'] ?? $settings->mulai_siang_jumat)) ?: $settings->mulai_siang_jumat, 0, 8),
                ];

                if ($request->has('lastAudit')) {
                    $settingsUpdate['last_audit'] = is_array($validated['lastAudit'] ?? null) ? $validated['lastAudit'] : null;
                }

                $settings->update($settingsUpdate);
            } elseif ($request->has('lastAudit')) {
                $settings->update([
                    'last_audit' => is_array($validated['lastAudit'] ?? null) ? $validated['lastAudit'] : null,
                ]);
            }

            $dosenList = $validated['dosen'] ?? [];
            if (is_array($dosenList)) {
                foreach ($dosenList as $d) {
                    if (! is_array($d)) {
                        continue;
                    }

                    $kode = mb_substr(CourseNormalizer::normalizeKodeDosen((string) ($d['kode'] ?? '')), 0, 32);
                    if ($kode === '' || $kode === '-') {
                        continue;
                    }

                    $namaRaw = trim((string) ($d['nama'] ?? ''));
                    $nama = mb_substr($namaRaw !== '' ? $namaRaw : $kode, 0, 150);
                    $statusRaw = trim((string) ($d['status'] ?? ''));
                    $status = mb_substr($statusRaw !== '' ? $statusRaw : 'Dosen Tetap', 0, 32);

                    Dosen::query()->updateOrCreate(
                        ['kode' => $kode],
                        ['nama' => $nama, 'status' => $status],
                    );

                    if (isset($d['ketersediaan']) && is_array($d['ketersediaan'])) {
                        $avail = $d['ketersediaan'];
                        $hari = is_array($avail['hari'] ?? null)
                            ? array_values(array_unique(array_map(fn (mixed $day): string => mb_strtoupper(trim((string) $day)), $avail['hari'])))
                            : KetersediaanDosen::DEFAULT_DAYS;

                        KetersediaanDosen::query()->updateOrCreate(
                            ['kode_dosen' => $kode],
                            [
                                'hari' => $hari !== [] ? $hari : KetersediaanDosen::DEFAULT_DAYS,
                                'start_time' => mb_substr(trim((string) ($avail['startTime'] ?? KetersediaanDosen::DEFAULT_START_TIME)) ?: KetersediaanDosen::DEFAULT_START_TIME, 0, 8),
                                'end_time' => mb_substr(trim((string) ($avail['endTime'] ?? KetersediaanDosen::DEFAULT_END_TIME)) ?: KetersediaanDosen::DEFAULT_END_TIME, 0, 8),
                                'jam_per_hari' => is_array($avail['jamPerHari'] ?? null) ? $avail['jamPerHari'] : null,
                                'is_custom' => (bool) ($avail['isCustom'] ?? false),
                            ],
                        );
                    }
                }
            }

            $this->syncCourses($validated['courses']);
        });

        if (ScheduleEntry::query()->doesntExist() || TimeSlot::query()->doesntExist()) {
            TimeSlotCalculator::syncTimeSlots(PengaturanWaktu::current());
        }

        $this->bridge->syncFromPenjadwalan($request->user());

        return response()->json([
            'data' => $this->buildJadwalState(),
        ]);
    }

    public function generate(Request $request): JsonResponse
    {
        $dedicatedLabRouting = $request->boolean('dedicatedLabRouting', true);
        $audit = $this->engine->generate($dedicatedLabRouting);

        if (TimeSlot::query()->doesntExist()) {
            TimeSlotCalculator::syncTimeSlots(PengaturanWaktu::current());
        }

        $this->bridge->syncFromPenjadwalan($request->user());

        return response()->json([
            'data' => [
                'audit' => $audit,
                'jadwal' => $this->buildJadwalState(),
            ],
        ]);
    }

    public function updateCourseSchedule(Request $request, int $id): JsonResponse
    {
        Ruangan::ensureSeeded();
        $course = MataKuliah::query()->with('segments')->find($id);

        if ($course === null) {
            return response()->json([
                'message' => 'Mata kuliah tidak ditemukan.',
                'code' => 'NOT_FOUND',
            ], 404);
        }

        $strictConflict = $request->boolean('strictConflict', true);
        $confirmSplit = $request->boolean('confirmSplit', false);
        $confirmBreakMode = $request->input('confirmBreakMode'); // 'split' | 'crash' | null

        $requestedMode = $request->input('activeDosenMode');
        if (is_string($requestedMode) && in_array($requestedMode, ['both', 'dosen1', 'dosen2'], true)) {
            $updates = ['active_dosen_mode' => $requestedMode];
            if (
                $requestedMode !== 'both' &&
                $course->segments->isEmpty() &&
                is_string($course->parked_reason) &&
                str_contains($course->parked_reason, 'Irisan hari/jam')
            ) {
                $updates['parked_reason'] = 'Belum terjadwal';
            }
            $course->update($updates);
            $course->refresh();

            $hasPlacementInput = $request->has('segments')
                || $request->has('day')
                || $request->has('room')
                || $request->has('pos')
                || $request->boolean('parked');
            if (! $hasPlacementInput) {
                return response()->json([
                    'data' => $this->buildJadwalState(),
                ]);
            }
        }

        // Move back to parking
        if ($request->boolean('parked') || $request->input('segments') === []) {
            DB::transaction(function () use ($course, $request): void {
                JadwalSegmen::query()->where('mata_kuliah_id', $course->id)->delete();
                $course->update([
                    'parked_reason' => (string) $request->input('parkedReason', 'Diparkir manual oleh Admin'),
                ]);
            });

            $this->bridge->syncFromPenjadwalan($request->user());

            return response()->json([
                'data' => $this->buildJadwalState(),
            ]);
        }

        $rawSegments = $request->input('segments');
        if (! is_array($rawSegments) || $rawSegments === []) {
            $day = mb_strtoupper(trim((string) $request->input('day', 'SENIN')));
            $room = (int) $request->input('room', 1);
            $pos = (int) $request->input('pos', 1);
            $len = (int) ($request->input('len') ?? max(1, (int) $course->sks));
            $includeBreak = $request->boolean('includeBreak', false);
            $rawSegments = [
                ['day' => $day, 'room' => $room, 'pos' => $pos, 'len' => $len, 'includeBreak' => $includeBreak],
            ];
        }

        $validation = $this->engine->validateCoursePlacement($course, $rawSegments, $strictConflict);

        if (! $validation['valid']) {
            if ($confirmBreakMode === 'crash' && ! empty($validation['requiresSplitConfirm']) && ! empty($validation['crashValid']) && ! empty($validation['crashProposal'])) {
                $rawSegments = $validation['crashProposal'];
            } elseif (($confirmSplit || $confirmBreakMode === 'split') && ! empty($validation['requiresSplitConfirm']) && ! empty($validation['splitValid']) && ! empty($validation['splitProposal'])) {
                $rawSegments = $validation['splitProposal'];
            } else {
                return response()->json([
                    'message' => $validation['reason'] ?? 'Jadwal tidak valid.',
                    'code' => ! empty($validation['requiresSplitConfirm']) ? 'BREAK_SPLIT_CONFIRMATION_REQUIRED' : 'SCHEDULE_CONFLICT',
                    'requires_split_confirm' => (bool) ($validation['requiresSplitConfirm'] ?? false),
                    'split_proposal' => $validation['splitProposal'] ?? null,
                    'split_valid' => (bool) ($validation['splitValid'] ?? false),
                    'split_reason' => $validation['splitReason'] ?? null,
                    'crash_proposal' => $validation['crashProposal'] ?? null,
                    'crash_valid' => (bool) ($validation['crashValid'] ?? false),
                    'crash_reason' => $validation['crashReason'] ?? null,
                ], 422);
            }
        }

        DB::transaction(function () use ($course, $rawSegments): void {
            JadwalSegmen::query()->where('mata_kuliah_id', $course->id)->delete();
            $course->update(['parked_reason' => null]);

            foreach (array_values($rawSegments) as $idx => $seg) {
                JadwalSegmen::query()->create([
                    'mata_kuliah_id' => $course->id,
                    'segmen_ke' => $idx + 1,
                    'hari' => mb_strtoupper(trim((string) $seg['day'])),
                    'ruangan_id' => (int) $seg['room'],
                    'pos_awal' => (int) $seg['pos'],
                    'panjang' => (int) $seg['len'],
                    'include_break' => (bool) ($seg['includeBreak'] ?? false),
                ]);
            }
        });

        $this->bridge->syncFromPenjadwalan($request->user());

        return response()->json([
            'data' => $this->buildJadwalState(),
        ]);
    }

    public function swap(Request $request): JsonResponse
    {
        Ruangan::ensureSeeded();
        $idA = (int) $request->input('courseIdA', $request->input('course_id_a', 0));
        $idB = (int) $request->input('courseIdB', $request->input('course_id_b', 0));
        $strictConflict = $request->boolean('strictConflict', true);

        if ($idA <= 0 || $idB <= 0 || $idA === $idB) {
            return response()->json([
                'message' => 'Pilih dua mata kuliah berbeda untuk ditukar (swap).',
                'code' => 'VALIDATION_ERROR',
            ], 422);
        }

        $courseA = MataKuliah::query()->with('segments')->find($idA);
        $courseB = MataKuliah::query()->with('segments')->find($idB);

        if ($courseA === null || $courseB === null) {
            return response()->json([
                'message' => 'Mata kuliah yang akan ditukar tidak ditemukan.',
                'code' => 'NOT_FOUND',
            ], 404);
        }

        // FR-S5: Swap dengan MK terpecah tidak diizinkan
        if ($courseA->segments->count() > 1 || $courseB->segments->count() > 1) {
            return response()->json([
                'message' => 'Swap dengan mata kuliah terpecah (di jam istirahat) tidak diizinkan.',
                'code' => 'SPLIT_COURSE_SWAP_FORBIDDEN',
            ], 422);
        }

        if ($courseA->segments->isEmpty() || $courseB->segments->isEmpty()) {
            return response()->json([
                'message' => 'Kedua mata kuliah harus sudah berada di matriks ruangan untuk ditukar.',
                'code' => 'VALIDATION_ERROR',
            ], 422);
        }

        $segA = $courseA->segments->first();
        $segB = $courseB->segments->first();

        if ((int) $segA->pos_awal === 0 || (int) $segB->pos_awal === 0 || $segA->include_break || $segB->include_break) {
            return response()->json([
                'message' => 'Swap langsung pada mata kuliah yang menabrak jam istirahat tidak diizinkan. Pindahkan salah satu kartu terlebih dahulu.',
                'code' => 'BREAK_CRASH_SWAP_FORBIDDEN',
            ], 422);
        }

        $targetForA = [[
            'day' => $segB->hari,
            'room' => (int) $segB->ruangan_id,
            'pos' => (int) $segB->pos_awal,
            'len' => max(1, (int) $courseA->sks),
        ]];

        $targetForB = [[
            'day' => $segA->hari,
            'room' => (int) $segA->ruangan_id,
            'pos' => (int) $segA->pos_awal,
            'len' => max(1, (int) $courseB->sks),
        ]];

        $checkA = $this->engine->validateCoursePlacement($courseA, $targetForA, $strictConflict, $courseB->id);
        if (! $checkA['valid']) {
            return response()->json([
                'message' => 'Swap ditolak untuk MK '.$courseA->kode.': '.($checkA['reason'] ?? 'Konflik jadwal.'),
                'code' => 'SWAP_CONFLICT',
            ], 422);
        }

        $checkB = $this->engine->validateCoursePlacement($courseB, $targetForB, $strictConflict, $courseA->id);
        if (! $checkB['valid']) {
            return response()->json([
                'message' => 'Swap ditolak untuk MK '.$courseB->kode.': '.($checkB['reason'] ?? 'Konflik jadwal.'),
                'code' => 'SWAP_CONFLICT',
            ], 422);
        }

        DB::transaction(function () use ($courseA, $courseB, $targetForA, $targetForB): void {
            JadwalSegmen::query()->whereIn('mata_kuliah_id', [$courseA->id, $courseB->id])->delete();

            JadwalSegmen::query()->create([
                'mata_kuliah_id' => $courseA->id,
                'segmen_ke' => 1,
                'hari' => $targetForA[0]['day'],
                'ruangan_id' => $targetForA[0]['room'],
                'pos_awal' => $targetForA[0]['pos'],
                'panjang' => $targetForA[0]['len'],
            ]);

            JadwalSegmen::query()->create([
                'mata_kuliah_id' => $courseB->id,
                'segmen_ke' => 1,
                'hari' => $targetForB[0]['day'],
                'ruangan_id' => $targetForB[0]['room'],
                'pos_awal' => $targetForB[0]['pos'],
                'panjang' => $targetForB[0]['len'],
            ]);
        });

        $this->bridge->syncFromPenjadwalan($request->user());

        return response()->json([
            'data' => $this->buildJadwalState(),
        ]);
    }

    public function showPengaturanWaktu(): JsonResponse
    {
        $s = PengaturanWaktu::current();

        return response()->json([
            'data' => $this->formatPengaturanWaktu($s),
        ]);
    }

    public function updatePengaturanWaktu(Request $request): JsonResponse
    {
        $s = PengaturanWaktu::current();

        $durasiSks = (int) $request->input('durasiSks', $s->durasi_sks);
        if ($durasiSks < 15 || $durasiSks > 120) {
            return response()->json([
                'message' => 'Durasi per SKS harus berada di antara 15 sampai 120 menit.',
                'code' => 'VALIDATION_ERROR',
            ], 422);
        }

        $mulaiPagi = trim((string) $request->input('mulaiPagi', $s->mulai_pagi));
        $mulaiPagiJumat = trim((string) $request->input('mulaiPagiJumat', $s->mulai_pagi_jumat));
        $mulaiSiangJumat = trim((string) $request->input('mulaiSiangJumat', $s->mulai_siang_jumat));

        $hasBreakStart = $request->filled('istirahatMulai');
        $hasBreakEnd = $request->filled('istirahatSelesai');
        $hasFriBreakStart = $request->filled('istirahatMulaiJumat');

        $istirahat = (int) $request->input('istirahat', $s->istirahat);
        $istirahatMulai = null;
        $istirahatSelesai = null;
        $istirahatMulaiJumat = null;

        if ($hasBreakStart || $hasBreakEnd) {
            $istirahatMulai = trim((string) $request->input('istirahatMulai', $s->istirahat_mulai ?? '12:00'));
            $istirahatSelesai = trim((string) $request->input('istirahatSelesai', $s->istirahat_selesai ?? '13:00'));

            $startMin = TimeSlotCalculator::timeToMinutes($mulaiPagi);
            $bStart = TimeSlotCalculator::timeToMinutes($istirahatMulai);
            $bEnd = TimeSlotCalculator::timeToMinutes($istirahatSelesai);

            if ($bStart < ($startMin + $durasiSks)) {
                return response()->json([
                    'message' => 'Jam mulai istirahat harus memberi ruang minimal 1 SKS setelah jam mulai pagi.',
                    'code' => 'VALIDATION_ERROR',
                ], 422);
            }
            if ($bEnd <= $bStart) {
                return response()->json([
                    'message' => 'Jam selesai istirahat harus lebih akhir dari jam mulai istirahat.',
                    'code' => 'VALIDATION_ERROR',
                ], 422);
            }
            $istirahat = $bEnd - $bStart;
        }

        if ($istirahat < 15 || $istirahat > 240) {
            return response()->json([
                'message' => 'Durasi istirahat harus berada di antara 15 sampai 240 menit.',
                'code' => 'VALIDATION_ERROR',
            ], 422);
        }

        if ($hasFriBreakStart) {
            $istirahatMulaiJumat = trim((string) $request->input('istirahatMulaiJumat'));
            $fStart = TimeSlotCalculator::timeToMinutes($mulaiPagiJumat);
            $fbStart = TimeSlotCalculator::timeToMinutes($istirahatMulaiJumat);
            $fbEnd = TimeSlotCalculator::timeToMinutes($mulaiSiangJumat);
            if ($fbStart < ($fStart + $durasiSks)) {
                return response()->json([
                    'message' => 'Jam mulai istirahat Jumat harus memberi ruang minimal 1 SKS setelah jam mulai pagi Jumat.',
                    'code' => 'VALIDATION_ERROR',
                ], 422);
            }
            if ($fbEnd <= $fbStart || ($fbEnd - $fbStart) < 15 || ($fbEnd - $fbStart) > 240) {
                return response()->json([
                    'message' => 'Rentang jam istirahat Jumat harus valid dengan durasi 15 sampai 240 menit.',
                    'code' => 'VALIDATION_ERROR',
                ], 422);
            }
        }

        $s->update([
            'durasi_sks' => $durasiSks,
            'mulai_pagi' => $mulaiPagi,
            'istirahat' => $istirahat,
            'istirahat_mulai' => $istirahatMulai,
            'istirahat_selesai' => $istirahatSelesai,
            'mulai_pagi_jumat' => $mulaiPagiJumat,
            'istirahat_mulai_jumat' => $istirahatMulaiJumat,
            'mulai_siang_jumat' => $mulaiSiangJumat,
        ]);

        if (ScheduleEntry::query()->doesntExist()) {
            TimeSlotCalculator::syncTimeSlots($s->fresh());
        }

        $this->bridge->syncFromPenjadwalan($request->user());

        return response()->json([
            'data' => [
                'pengaturanWaktu' => $this->formatPengaturanWaktu($s->fresh()),
                'jadwal' => $this->buildJadwalState(),
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatPengaturanWaktu(PengaturanWaktu $s): array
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
    private function buildJadwalState(): array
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
     * Synchronize courses in place so existing IDs, PJMK tokens, and PJ assignments are preserved.
     *
     * @param  array<int, mixed>  $courses
     */
    private function syncCourses(array $courses): void
    {
        JadwalSegmen::query()->delete();

        $parsedCourses = [];
        foreach ($courses as $course) {
            if (! is_array($course)) {
                continue;
            }

            $parsed = $this->buildCourseSyncPayload($course);
            if ($parsed === null) {
                continue;
            }

            $uniqueKey = $parsed['key'];
            if (! isset($parsedCourses[$uniqueKey])) {
                $parsedCourses[$uniqueKey] = $parsed;
            }
        }

        $existingByKey = [];
        $idsToDelete = [];
        foreach (MataKuliah::query()->get() as $existing) {
            $key = $this->courseUniqueKey(
                (string) $existing->prodi,
                (string) $existing->kode,
                (string) $existing->nama,
                (string) $existing->semester,
                (string) $existing->kelas,
            );

            if (isset($parsedCourses[$key]) && ! isset($existingByKey[$key])) {
                $existingByKey[$key] = $existing;
            } else {
                $idsToDelete[] = $existing->id;
            }
        }

        if ($idsToDelete !== []) {
            MataKuliah::query()->whereIn('id', $idsToDelete)->delete();
        }

        $usedTokens = [];
        foreach ($existingByKey as $existing) {
            if (is_string($existing->pjmk_token) && $existing->pjmk_token !== '') {
                $usedTokens[$existing->pjmk_token] = true;
            }
        }

        foreach ($parsedCourses as $uniqueKey => $parsed) {
            $attributes = $parsed['attributes'];
            $existing = $existingByKey[$uniqueKey] ?? null;

            if ($existing instanceof MataKuliah) {
                $existing->update($attributes);
                $mk = $existing;
            } else {
                $candidateToken = $parsed['candidateToken'];
                if ($candidateToken !== null && ! isset($usedTokens[$candidateToken])) {
                    $attributes['pjmk_token'] = $candidateToken;
                }

                $mk = MataKuliah::query()->create($attributes);
                if (is_string($mk->pjmk_token) && $mk->pjmk_token !== '') {
                    $usedTokens[$mk->pjmk_token] = true;
                }
            }

            $this->syncCourseSegments($mk->id, $parsed['segments']);
        }
    }

    /**
     * Normalize a raw synced course payload into database attributes and segments.
     *
     * @param  array<string, mixed>  $course
     * @return array{key: string, attributes: array<string, mixed>, candidateToken: ?string, segments: array<int, mixed>}|null
     */
    private function buildCourseSyncPayload(array $course): ?array
    {
        $prodi = mb_substr(CourseNormalizer::normalizeProdi((string) ($course['prodi'] ?? '')), 0, 64);
        $kode = mb_substr(mb_strtoupper(trim((string) ($course['kode'] ?? ''))), 0, 32);
        $nama = mb_substr(trim((string) ($course['nama'] ?? '')), 0, 180);

        if ($kode === '' || $nama === '') {
            return null;
        }

        $semester = mb_substr(CourseNormalizer::normalizeDecimal($course['semester'] ?? '1'), 0, 16);
        if ($semester === '') {
            $semester = '1';
        }

        $kelas = mb_substr(trim((string) ($course['kelas'] ?? 'A')), 0, 32);
        if ($kelas === '') {
            $kelas = 'A';
        }

        $rawD1 = trim((string) ($course['kodeDosen1'] ?? ''));
        $kodeDosen1 = ($rawD1 !== '' && $rawD1 !== '-')
            ? mb_substr(CourseNormalizer::normalizeKodeDosen($rawD1), 0, 32)
            : null;

        $rawD2 = trim((string) ($course['kodeDosen2'] ?? ''));
        $kodeDosen2 = ($rawD2 !== '' && $rawD2 !== '-')
            ? mb_substr(CourseNormalizer::normalizeKodeDosen($rawD2), 0, 32)
            : null;
        if ($kodeDosen1 !== null && $kodeDosen2 === $kodeDosen1) {
            $kodeDosen2 = null;
        }

        $activeMode = trim((string) ($course['activeDosenMode'] ?? 'both'));
        if (! in_array($activeMode, ['both', 'dosen1', 'dosen2'], true)) {
            $activeMode = 'both';
        }

        $statusAntrean = trim((string) ($course['statusAntrean'] ?? 'ready'));
        if (! in_array($statusAntrean, ['ready', 'pending_dosen'], true)) {
            $statusAntrean = 'ready';
        }

        $rawDosen1 = isset($course['rawDosen1']) && trim((string) $course['rawDosen1']) !== ''
            ? mb_substr(trim((string) $course['rawDosen1']), 0, 150)
            : null;
        $rawDosen2 = isset($course['rawDosen2']) && trim((string) $course['rawDosen2']) !== ''
            ? mb_substr(trim((string) $course['rawDosen2']), 0, 150)
            : null;

        $sourceFile = isset($course['sourceFile']) && trim((string) $course['sourceFile']) !== ''
            ? mb_substr(trim((string) $course['sourceFile']), 0, 180)
            : null;
        $parkedReason = isset($course['parkedReason']) && trim((string) $course['parkedReason']) !== ''
            ? mb_substr(trim((string) $course['parkedReason']), 0, 255)
            : null;

        $segments = is_array($course['segments'] ?? null) ? $course['segments'] : [];

        return [
            'key' => $this->courseUniqueKey($prodi, $kode, $nama, $semester, $kelas),
            'attributes' => [
                'prodi' => $prodi,
                'kode' => $kode,
                'nama' => $nama,
                'sks' => max(0, min(255, CourseNormalizer::normalizeSks($course['sks'] ?? 0))),
                'semester' => $semester,
                'kelas' => $kelas,
                'kode_dosen_1' => $kodeDosen1,
                'kode_dosen_2' => $kodeDosen2,
                'active_dosen_mode' => $activeMode,
                'raw_dosen_1' => $rawDosen1,
                'raw_dosen_2' => $rawDosen2,
                'kebutuhan_ruang' => mb_substr(CourseNormalizer::normalizeKebutuhanRuang((string) ($course['kebutuhanRuang'] ?? 'Ruang Kelas Biasa')), 0, 64),
                'status_antrean' => $statusAntrean,
                'source_file' => $sourceFile,
                'parked_reason' => $parkedReason,
            ],
            'candidateToken' => MataKuliah::normalizeCandidatePjmkToken(
                isset($course['pjmkToken']) && is_string($course['pjmkToken']) ? $course['pjmkToken'] : null
            ),
            'segments' => $segments,
        ];
    }

    /**
     * Recreate schedule segments for a synchronized course.
     *
     * @param  array<int, mixed>  $segments
     */
    private function syncCourseSegments(int $mataKuliahId, array $segments): void
    {
        $segNum = 1;
        foreach ($segments as $seg) {
            if (! is_array($seg)) {
                continue;
            }

            $hari = mb_strtoupper(trim((string) ($seg['day'] ?? '')));
            $ruanganId = (int) ($seg['room'] ?? 0);
            $posAwal = (int) ($seg['pos'] ?? -1);
            $panjang = (int) ($seg['len'] ?? 0);

            if ($hari === '' || $ruanganId < 1 || $ruanganId > 255 || $posAwal < 0 || $posAwal > 255 || $panjang < 1 || $panjang > 255) {
                continue;
            }

            JadwalSegmen::query()->create([
                'mata_kuliah_id' => $mataKuliahId,
                'segmen_ke' => $segNum++,
                'hari' => mb_substr($hari, 0, 16),
                'ruangan_id' => $ruanganId,
                'pos_awal' => $posAwal,
                'panjang' => $panjang,
                'include_break' => (bool) ($seg['includeBreak'] ?? false),
            ]);
        }
    }

    private function courseUniqueKey(string $prodi, string $kode, string $nama, string $semester, string $kelas): string
    {
        return mb_strtoupper("{$prodi}|{$kode}|{$nama}|{$semester}|{$kelas}");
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
