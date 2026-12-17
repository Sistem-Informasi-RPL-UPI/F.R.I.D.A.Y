<?php

namespace App\Modules\Penjadwalan\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\Dosen\Models\KetersediaanDosen;
use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\MataKuliah\Services\CourseNormalizer;
use App\Modules\Penjadwalan\Http\Requests\SyncJadwalRequest;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Penjadwalan\Services\CourseSyncService;
use App\Modules\Penjadwalan\Services\JadwalStateBuilder;
use App\Modules\Penjadwalan\Services\PenjadwalanSchedulingBridge;
use App\Modules\Penjadwalan\Services\PrdScheduleEngine;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\Scheduling\Models\ScheduleEntry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PenjadwalanController extends Controller
{
    public function __construct(
        private readonly JadwalStateBuilder $state,
        private readonly CourseSyncService $courseSync,
        private readonly PrdScheduleEngine $engine,
        private readonly PenjadwalanSchedulingBridge $bridge,
    ) {}

    public function showJadwal(): JsonResponse
    {
        return response()->json([
            'data' => $this->state->buildJadwalState(),
        ]);
    }

    public function showPublicJadwal(): JsonResponse
    {
        $state = $this->state->buildJadwalState();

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

    public function sync(SyncJadwalRequest $request): JsonResponse
    {
        $validated = $request->validated();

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

            $this->courseSync->syncCourses($validated['courses']);
        });

        if (ScheduleEntry::query()->doesntExist() || TimeSlot::query()->doesntExist()) {
            TimeSlotCalculator::syncTimeSlots(PengaturanWaktu::current());
        }

        $this->bridge->syncFromPenjadwalan($request->user());

        return response()->json([
            'data' => $this->state->buildJadwalState(),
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
                'jadwal' => $this->state->buildJadwalState(),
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
                    'data' => $this->state->buildJadwalState(),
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
                'data' => $this->state->buildJadwalState(),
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
            'data' => $this->state->buildJadwalState(),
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
            'data' => $this->state->buildJadwalState(),
        ]);
    }

    public function showPengaturanWaktu(): JsonResponse
    {
        $s = PengaturanWaktu::current();

        return response()->json([
            'data' => $this->state->formatPengaturanWaktu($s),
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
                'pengaturanWaktu' => $this->state->formatPengaturanWaktu($s->fresh()),
                'jadwal' => $this->state->buildJadwalState(),
            ],
        ]);
    }
}
