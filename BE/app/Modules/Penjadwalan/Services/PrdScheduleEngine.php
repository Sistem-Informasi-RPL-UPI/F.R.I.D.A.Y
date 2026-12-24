<?php

namespace App\Modules\Penjadwalan\Services;

use App\Modules\Dosen\Models\Dosen;
use App\Modules\Dosen\Models\KetersediaanDosen;
use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\MataKuliah\Services\CourseNormalizer;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Ruangan\Models\Ruangan;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PrdScheduleEngine
{
    /**
     * Validates candidate segment(s) for a course against all active courses in the schedule.
     *
     * @param  array<int, array{day: string, room: int, pos: int, len: int, includeBreak?: bool}>  $candidateSegments
     * @return array<string, mixed>
     */
    public function validateCoursePlacement(
        MataKuliah $course,
        array $candidateSegments,
        bool $strictConflict = true,
        ?int $ignoreCourseId = null,
        ?PengaturanWaktu $settings = null
    ): array {
        $settings ??= PengaturanWaktu::current();
        $lecturers = Dosen::query()->with('ketersediaan')->get()->keyBy('kode');
        $rooms = Ruangan::query()->get()->keyBy('id');

        if ($candidateSegments === []) {
            return ['valid' => true, 'reason' => null];
        }

        // Check if a single segment touches or crosses the break
        if (count($candidateSegments) === 1) {
            $seg = $candidateSegments[0];
            $segDay = mb_strtoupper(trim((string) $seg['day']));
            $pos = (int) $seg['pos'];
            $len = (int) $seg['len'];
            $includeBreak = (bool) ($seg['includeBreak'] ?? false);
            $endPos = $pos + $len - 1;
            $morningMax = TimeSlotCalculator::getMorningMaxPos($segDay, $settings);
            $touchesBreak = $pos === 0 || ($pos >= 1 && $pos <= $morningMax && $endPos > $morningMax);

            if (! $includeBreak && $touchesBreak) {
                $len1 = $morningMax - $pos + 1;
                $len2 = $len - $len1;
                $splitProposal = $pos === 0
                    ? [
                        ['day' => $segDay, 'room' => (int) $seg['room'], 'pos' => $morningMax + 1, 'len' => $len, 'includeBreak' => false],
                    ]
                    : [
                        ['day' => $segDay, 'room' => (int) $seg['room'], 'pos' => $pos, 'len' => $len1, 'includeBreak' => false],
                        ['day' => $segDay, 'room' => (int) $seg['room'], 'pos' => $morningMax + 1, 'len' => $len2, 'includeBreak' => false],
                    ];
                $crashProposal = [
                    ['day' => $segDay, 'room' => (int) $seg['room'], 'pos' => $pos, 'len' => $len, 'includeBreak' => true],
                ];

                $splitCheck = $this->validateCoursePlacement($course, $splitProposal, $strictConflict, $ignoreCourseId, $settings);
                $crashCheck = $this->validateCoursePlacement($course, $crashProposal, $strictConflict, $ignoreCourseId, $settings);

                if (! $splitCheck['valid'] && ! $crashCheck['valid']) {
                    return [
                        'valid' => false,
                        'reason' => $splitCheck['reason'] ?? $crashCheck['reason'],
                    ];
                }

                $reason = $pos === 0
                    ? "Mata kuliah ini ({$len} SKS) diletakkan pada jam istirahat. Pilih tabrak jam istirahat (istirahat dihitung 1 SKS) atau lompat dilanjutkan setelah istirahat?"
                    : "Mata kuliah ini ({$len} SKS) akan menabrak jam istirahat. Pecah menjadi {$len1} SKS sebelum istirahat dan {$len2} SKS sesudah istirahat?";

                return [
                    'valid' => false,
                    'requiresSplitConfirm' => true,
                    'splitProposal' => $splitProposal,
                    'splitValid' => (bool) $splitCheck['valid'],
                    'splitReason' => $splitCheck['reason'],
                    'crashProposal' => $crashProposal,
                    'crashValid' => (bool) $crashCheck['valid'],
                    'crashReason' => $crashCheck['reason'],
                    'reason' => $reason,
                ];
            }
        }

        // Rule: if 2 segments (split across break), must be on the same day and room, seg 1 ends at morningMax and seg 2 starts at morningMax+1
        if (count($candidateSegments) === 2) {
            $s1 = $candidateSegments[0];
            $s2 = $candidateSegments[1];
            $splitDay = mb_strtoupper(trim((string) $s1['day']));
            $morningMax = TimeSlotCalculator::getMorningMaxPos($splitDay, $settings);
            if ($splitDay !== mb_strtoupper(trim((string) $s2['day'])) || (int) $s1['room'] !== (int) $s2['room']) {
                return [
                    'valid' => false,
                    'reason' => 'Kedua segmen mata kuliah terpecah harus berada pada hari dan ruangan yang sama.',
                ];
            }
            if (((int) $s1['pos'] + (int) $s1['len'] - 1) !== $morningMax || (int) $s2['pos'] !== $morningMax + 1) {
                $afterBreakPos = $morningMax + 1;

                return [
                    'valid' => false,
                    'reason' => "Pemecahan mata kuliah hanya diizinkan tepat mengapit jam istirahat (berakhir di Pos {$morningMax} dan lanjut di Pos {$afterBreakPos}).",
                ];
            }
        }

        // Load all other scheduled segments
        $otherCourses = MataKuliah::query()
            ->with('segments')
            ->where('id', '!=', $course->id)
            ->when($ignoreCourseId !== null, fn ($q) => $q->where('id', '!=', $ignoreCourseId))
            ->get();

        foreach ($candidateSegments as $seg) {
            $day = mb_strtoupper(trim((string) $seg['day']));
            $roomId = (int) $seg['room'];
            $pos = (int) $seg['pos'];
            $len = (int) $seg['len'];
            $includeBreak = (bool) ($seg['includeBreak'] ?? false);

            if (! in_array($day, TimeSlotCalculator::DAYS, true)) {
                return ['valid' => false, 'reason' => "Hari {$day} tidak valid."];
            }

            $segIsKbkRoom = TimeSlotCalculator::isKbkRoom($roomId);
            $segIsKbkPos = TimeSlotCalculator::isKbkPos($pos);

            if ($roomId < 1 || $roomId > TimeSlotCalculator::KBK_ROOM_MAX) {
                return ['valid' => false, 'reason' => "Nomor ruangan {$roomId} di luar rentang 1–37 atau KBK Online 38–42."];
            }

            if ($segIsKbkRoom) {
                if (! $segIsKbkPos || ($pos + $len - 1) > TimeSlotCalculator::KBK_POS_END) {
                    return [
                        'valid' => false,
                        'reason' => 'Slot KBK Malam Online hanya menyediakan 3 Pos malam (M1–M3, 19:00–21:30) untuk maksimal 3 SKS.',
                    ];
                }
            } elseif ($segIsKbkPos) {
                return [
                    'valid' => false,
                    'reason' => 'Slot malam (Pos M1–M3) hanya dapat digunakan pada Ruang KBK Online.',
                ];
            }

            $dayTotalPos = TimeSlotCalculator::getTotalPosForDay($day);
            $span = TimeSlotCalculator::getSegmentVisualSpan($day, $pos, $len, $includeBreak, $settings);
            if (! $span['valid']) {
                return [
                    'valid' => false,
                    'reason' => $segIsKbkRoom
                        ? 'Slot KBK Malam Online hanya menyediakan 3 Pos malam (M1–M3, 19:00–21:30).'
                        : "Sisa slot waktu pada sesi siang tidak cukup untuk {$len} SKS (melebihi Pos {$dayTotalPos} untuk hari {$day}).",
                ];
            }

            // Check lecturer availability window (day & time) — skipped for KBK Malam Online
            if ($strictConflict && ! $segIsKbkRoom) {
                $timeRange = TimeSlotCalculator::getSegmentTimeRange($day, $pos, $len, $settings, $includeBreak);
                $segStartMin = TimeSlotCalculator::timeToMinutes($timeRange['startTime']);
                $segEndMin = TimeSlotCalculator::timeToMinutes($timeRange['endTime']);

                foreach ($course->getEffectiveDosenCodes() as $kodeDosen) {
                    $dosen = $lecturers->get($kodeDosen);
                    $k = $dosen?->ketersediaan;
                    $allowedDays = $k?->hari ?? KetersediaanDosen::DEFAULT_DAYS;
                    $dayWin = $k?->getDayWindow($day) ?? [
                        'startTime' => KetersediaanDosen::DEFAULT_START_TIME,
                        'endTime' => KetersediaanDosen::DEFAULT_END_TIME,
                    ];
                    $allowedStart = TimeSlotCalculator::timeToMinutes($dayWin['startTime']);
                    $allowedEnd = TimeSlotCalculator::timeToMinutes($dayWin['endTime']);

                    if (! in_array($day, $allowedDays, true)) {
                        $nama = $dosen?->nama ?? $kodeDosen;

                        return [
                            'valid' => false,
                            'reason' => "Dosen {$kodeDosen} ({$nama}) tidak bersedia mengajar pada hari {$day}.",
                        ];
                    }

                    if ($segStartMin < $allowedStart || $segEndMin > $allowedEnd) {
                        $nama = $dosen?->nama ?? $kodeDosen;
                        $jamDosen = "{$dayWin['startTime']}–{$dayWin['endTime']}";

                        return [
                            'valid' => false,
                            'reason' => "Jam slot ({$timeRange['label']}) berada di luar jam ketersediaan Dosen {$kodeDosen} ({$nama} pada hari {$day}: {$jamDosen}).",
                        ];
                    }
                }
            }

            // Check collisions with other courses
            foreach ($otherCourses as $other) {
                foreach ($other->segments as $otherSeg) {
                    if ($otherSeg->hari !== $day) {
                        continue;
                    }
                    if (TimeSlotCalculator::isKbkPos($pos) !== TimeSlotCalculator::isKbkPos((int) $otherSeg->pos_awal)) {
                        continue;
                    }

                    $otherSpan = TimeSlotCalculator::getSegmentVisualSpan(
                        $day,
                        (int) $otherSeg->pos_awal,
                        (int) $otherSeg->panjang,
                        (bool) $otherSeg->include_break,
                        $settings
                    );
                    if (! $otherSpan['valid']) {
                        continue;
                    }

                    $overlapsPos = max($span['startIdx'], $otherSpan['startIdx']) <= min($span['endIdx'], $otherSpan['endIdx']);

                    if (! $overlapsPos) {
                        continue;
                    }

                    $hitIdx = max($span['startIdx'], $otherSpan['startIdx']);
                    $hitSlot = $span['slots'][$hitIdx] ?? null;
                    $hitLabel = ! empty($hitSlot['isBreak'])
                        ? 'Jam Istirahat'
                        : (TimeSlotCalculator::isKbkPos($pos)
                            ? 'Malam M'.(((int) ($hitSlot['pos'] ?? $pos)) - TimeSlotCalculator::KBK_POS_START + 1)
                            : 'Pos '.($hitSlot['pos'] ?? $pos));

                    // 1. Room conflict (always enforced)
                    if ((int) $otherSeg->ruangan_id === $roomId) {
                        $roomKode = TimeSlotCalculator::isKbkRoom($roomId)
                            ? 'KBK-OL-'.($roomId - TimeSlotCalculator::KBK_ROOM_MIN + 1)
                            : ($rooms->get($roomId)?->kode ?? "Ruang {$roomId}");

                        return [
                            'valid' => false,
                            'reason' => "Bentrok ruangan {$roomKode} pada hari {$day} {$hitLabel} dengan MK {$other->kode} ({$other->prodi} {$other->semester}{$other->kelas}).",
                        ];
                    }

                    if (! $strictConflict) {
                        continue;
                    }

                    // 2. Lecturer conflict
                    $myLecturers = $course->getEffectiveDosenCodes();
                    $otherLecturers = $other->getEffectiveDosenCodes();
                    $sharedLecturers = array_values(array_intersect($myLecturers, $otherLecturers));

                    if ($sharedLecturers !== []) {
                        $conflictCode = $sharedLecturers[0];
                        $conflictName = $lecturers->get($conflictCode)?->nama ?? $conflictCode;
                        $otherRoomKode = $rooms->get($otherSeg->ruangan_id)?->kode ?? "Ruang {$otherSeg->ruangan_id}";

                        return [
                            'valid' => false,
                            'reason' => "Bentrok dosen {$conflictCode} ({$conflictName}) pada hari {$day} {$hitLabel} dengan MK {$other->kode} di {$otherRoomKode}.",
                        ];
                    }

                    // 3. Student Cohort conflict (Prodi|Semester|Kelas)
                    $myCohort = "{$course->prodi}|{$course->semester}|{$course->kelas}";
                    $otherCohort = "{$other->prodi}|{$other->semester}|{$other->kelas}";

                    if ($myCohort === $otherCohort) {
                        $otherRoomKode = $rooms->get($otherSeg->ruangan_id)?->kode ?? "Ruang {$otherSeg->ruangan_id}";

                        return [
                            'valid' => false,
                            'reason' => "Bentrok kelompok mahasiswa ({$course->prodi} Semester {$course->semester} Kelas {$course->kelas}) pada hari {$day} {$hitLabel} dengan MK {$other->kode} di {$otherRoomKode}.",
                        ];
                    }
                }
            }
        }

        return ['valid' => true, 'reason' => null];
    }

    /**
     * Generates initial conflict-free schedule with soft-constraint load balancing (PRD Section 6.4).
     *
     * @return array<string, mixed>
     */
    public function generate(bool $dedicatedLabRouting = true): array
    {
        Ruangan::ensureSeeded();
        $settings = PengaturanWaktu::current();
        $lecturers = Dosen::query()->with('ketersediaan')->get()->keyBy('kode');

        $allCourses = MataKuliah::query()
            ->where('status_antrean', 'ready')
            ->get();

        // Precompute start/end minutes for each day and pos
        $daySlotTimes = [];
        foreach (TimeSlotCalculator::DAYS as $day) {
            foreach (TimeSlotCalculator::buildDaySlots($day, $settings) as $slot) {
                if (! $slot['isBreak'] && $slot['pos'] !== null) {
                    $daySlotTimes[$day][$slot['pos']] = [
                        'start' => TimeSlotCalculator::timeToMinutes($slot['startTime']),
                        'end' => TimeSlotCalculator::timeToMinutes($slot['endTime']),
                    ];
                }
            }
        }

        // Opsi B + Opsi 1: Auto-split non-intersecting 2-lecturer groups with N >= 2 classes:
        // ceil(N/2) -> 'dosen1', floor(N/2) -> 'dosen2'. N = 1 stays 'both' (parked).
        $resolvedModes = [];
        $nonIntersectingGroups = [];

        foreach ($allCourses as $mk) {
            $existingMode = $mk->active_dosen_mode ?: 'both';
            $resolvedModes[$mk->id] = $existingMode;

            if ($mk->kebutuhan_ruang === 'Online' || (int) $mk->sks === 0) {
                continue;
            }
            if (
                $existingMode !== 'both' ||
                $mk->kode_dosen_1 === null || $mk->kode_dosen_1 === '' ||
                $mk->kode_dosen_2 === null || $mk->kode_dosen_2 === '' ||
                $mk->kode_dosen_1 === $mk->kode_dosen_2
            ) {
                continue;
            }

            $pairWindows = $this->getAllowedDayWindowsIntersection([$mk->kode_dosen_1, $mk->kode_dosen_2], $lecturers);
            if (! $this->hasUsableSlotForSks((int) $mk->sks, $pairWindows, $daySlotTimes, $settings)) {
                $groupKey = mb_strtoupper(trim((string) $mk->prodi)).'|'
                    .mb_strtoupper(trim((string) $mk->kode)).'|'
                    .mb_strtoupper(trim((string) $mk->nama)).'|'
                    .mb_strtoupper(trim((string) $mk->semester)).'|'
                    .$mk->kode_dosen_1.'|'.$mk->kode_dosen_2;
                $nonIntersectingGroups[$groupKey][] = $mk;
            }
        }

        foreach ($nonIntersectingGroups as $group) {
            if (count($group) < 2) {
                continue;
            }
            usort(
                $group,
                fn (MataKuliah $a, MataKuliah $b): int => strnatcasecmp((string) $a->kelas, (string) $b->kelas)
                    ?: $this->compareCoursesCanonically($a, $b, $lecturers)
            );
            $firstHalf = (int) ceil(count($group) / 2);
            foreach (array_values($group) as $idx => $mk) {
                $resolvedModes[$mk->id] = $idx < $firstHalf ? 'dosen1' : 'dosen2';
            }
        }

        // Total SKS per lecturer for FR-G3 priority sorting
        $lecturerTotalSks = [];
        foreach ($allCourses as $mk) {
            if ($mk->kebutuhan_ruang === 'Online' || (int) $mk->sks === 0) {
                continue;
            }
            foreach ($mk->getEffectiveDosenCodes($resolvedModes[$mk->id] ?? null) as $code) {
                $lecturerTotalSks[$code] = ($lecturerTotalSks[$code] ?? 0) + (int) $mk->sks;
            }
        }

        $onlineCount = 0;
        $zeroSksCount = 0;
        $stage1 = [];
        $stage2 = [];

        foreach ($allCourses as $mk) {
            if ($mk->kebutuhan_ruang === 'Online') {
                $onlineCount++;

                continue;
            }
            if ((int) $mk->sks === 0) {
                $zeroSksCount++;

                continue;
            }

            if ($mk->kebutuhan_ruang === 'Laboratorium Praktikum') {
                $stage2[] = $mk;
            } else {
                $stage1[] = $mk;
            }
        }

        $prioritySorter = function (MataKuliah $a, MataKuliah $b) use ($lecturers, $lecturerTotalSks, $resolvedModes): int {
            $aCodes = $a->getEffectiveDosenCodes($resolvedModes[$a->id] ?? null);
            $bCodes = $b->getEffectiveDosenCodes($resolvedModes[$b->id] ?? null);

            // 1. Dosen jadwal khusus first
            $aCustom = $this->hasCustomSchedule($aCodes, $lecturers) ? 1 : 0;
            $bCustom = $this->hasCustomSchedule($bCodes, $lecturers) ? 1 : 0;
            if ($aCustom !== $bCustom) {
                return $bCustom <=> $aCustom;
            }

            // 2. SKS terbesar
            if ((int) $a->sks !== (int) $b->sks) {
                return (int) $b->sks <=> (int) $a->sks;
            }

            // 3. Total SKS dosen terbanyak
            $aLecSks = array_sum(array_map(fn (string $c): int => (int) ($lecturerTotalSks[$c] ?? 0), $aCodes));
            $bLecSks = array_sum(array_map(fn (string $c): int => (int) ($lecturerTotalSks[$c] ?? 0), $bCodes));
            if ($aLecSks !== $bLecSks) {
                return $bLecSks <=> $aLecSks;
            }

            // 4. Team Teaching first
            $aTeam = count($aCodes) > 1 ? 1 : 0;
            $bTeam = count($bCodes) > 1 ? 1 : 0;
            if ($aTeam !== $bTeam) {
                return $bTeam <=> $aTeam;
            }

            return $this->compareCoursesCanonically($a, $b, $lecturers);
        };

        usort($stage1, $prioritySorter);
        usort($stage2, $prioritySorter);

        // Occupancy trackers in memory for fast generation
        $roomBusy = [];     // [$day][$room][$pos] = true
        $lecturerBusy = []; // [$code][$day][$pos] = true
        $cohortBusy = [];   // [$cohort][$day][$pos] = true

        // Soft constraint trackers (FR-G7, FR-G8, FR-G9, plus morning/afternoon session balance)
        $lecturerDailySks = []; // [$code][$day] = int
        $lecturerSessionSks = []; // [$code]['pagi'|'siang'] = int
        $lecturerRoomUses = []; // [$code][$room] = int
        $roomTotalUses = []; // [$room] = int
        $matrixDailySks = [
            'SENIN' => 0,
            'SELASA' => 0,
            'RABU' => 0,
            'KAMIS' => 0,
            'JUMAT' => 0,
        ];
        $matrixSessionSks = ['pagi' => 0, 'siang' => 0];

        $placements = []; // [$mkId => ['day' => ..., 'room' => ..., 'pos' => ..., 'len' => ...]]
        $parkedReasons = [];
        $overflowCount = 0;

        foreach ($allCourses as $mk) {
            if ($mk->kebutuhan_ruang === 'Online') {
                $parkedReasons[$mk->id] = 'Mata kuliah Online/Daring';
            } elseif ((int) $mk->sks === 0) {
                $parkedReasons[$mk->id] = 'Mata kuliah 0 SKS';
            }
        }

        foreach (array_merge($stage1, $stage2) as $mk) {
            $sks = (int) $mk->sks;
            $cohort = "{$mk->prodi}|{$mk->semester}|{$mk->kelas}";
            $codes = $mk->getEffectiveDosenCodes($resolvedModes[$mk->id] ?? null);

            // Allowed day + time intersection per day for active lecturer(s)
            $dayWindows = $this->getAllowedDayWindowsIntersection($codes, $lecturers);

            if ($dayWindows === []) {
                $parkedReasons[$mk->id] = 'Irisan hari/jam ketersediaan Dosen 1 dan Dosen 2 kosong. Klik kartu untuk memilih jadwal Dosen 1 atau Dosen 2.';
                $overflowCount++;

                continue;
            }

            $bestCandidate = null;
            $bestScore = null;

            foreach ($dayWindows as $day => $timeWindow) {
                $morningMax = TimeSlotCalculator::getMorningMaxPos($day, $settings);
                $maxAutoPos = TimeSlotCalculator::getTotalPosForDay($day);
                for ($pos = 1; $pos <= $maxAutoPos; $pos++) {
                    $endPos = $pos + $sks - 1;

                    // FR-G4: Never split across break (morning vs afternoon session)
                    if ($pos <= $morningMax && $endPos > $morningMax) {
                        continue;
                    }
                    if ($endPos > $maxAutoPos) {
                        continue;
                    }

                    // Check time window against lecturer allowed hours
                    $slotStart = $daySlotTimes[$day][$pos]['start'] ?? 0;
                    $slotEnd = $daySlotTimes[$day][$endPos]['end'] ?? 9999;
                    if ($slotStart < $timeWindow['start'] || $slotEnd > $timeWindow['end']) {
                        continue;
                    }

                    // Check cohort & lecturer availability across [$pos..$endPos]
                    $conflict = false;
                    for ($p = $pos; $p <= $endPos; $p++) {
                        if (! empty($cohortBusy[$cohort][$day][$p])) {
                            $conflict = true;
                            break;
                        }
                        foreach ($codes as $code) {
                            if (! empty($lecturerBusy[$code][$day][$p])) {
                                $conflict = true;
                                break 2;
                            }
                        }
                    }

                    if ($conflict) {
                        continue;
                    }

                    // FR-G2 + Dedicated Lab Routing (with fallback to regular rooms 1..22 + 42 (B.04.000) + 43 (B.04.005)):
                    // - RPL + Laboratorium Praktikum -> Room 24 (E2.005 LABKOM RPL) first, fallback regular rooms
                    // - Teknik Komputer + Laboratorium Praktikum -> Rooms 27 (LAB ROBOTIKA), 25 (LABKOM PGSD), 35 (LAB. Inovasi Teknologi & Media) first, fallback regular rooms
                    // - PMM + Teori/Praktikum -> Rooms 26 (LABKOM MULTIMEDIA), 35 (LAB. Inovasi Teknologi & Media) first, fallback regular rooms
                    // - Others -> Regular rooms (1..22, 42, 43)
                    $normProdi = mb_strtoupper(trim((string) $mk->prodi));
                    $isLab = $mk->kebutuhan_ruang === 'Laboratorium Praktikum';
                    $regularRooms = array_merge(range(1, 22), [42, 43]);
                    if ($dedicatedLabRouting && $isLab && $normProdi === 'RPL') {
                        $targetRooms = array_merge([24], $regularRooms);
                    } elseif ($dedicatedLabRouting && $isLab && in_array($normProdi, ['TEKNIK KOMPUTER', 'TEKKOM', 'TEKOM'], true)) {
                        $targetRooms = array_merge([27, 25, 35], $regularRooms);
                    } elseif ($dedicatedLabRouting && in_array($normProdi, ['PMM', 'PENDIDIKAN MULTIMEDIA'], true)) {
                        $targetRooms = array_merge([26, 35], $regularRooms);
                    } else {
                        $targetRooms = $regularRooms;
                    }

                    foreach ($targetRooms as $rIdx => $room) {
                        $roomOccupied = false;
                        for ($p = $pos; $p <= $endPos; $p++) {
                            if (! empty($roomBusy[$day][$room][$p])) {
                                $roomOccupied = true;
                                break;
                            }
                        }

                        if ($roomOccupied) {
                            continue;
                        }

                        $sessionKey = $pos <= $morningMax ? 'pagi' : 'siang';

                        // Compute soft-constraint score tuple (lower is better):
                        // 1. FR-G8: Max daily SKS of assigned lecturer(s) on this day BEFORE adding this course
                        // 2. Balance morning (Pos 1-6) vs afternoon (Pos 7-12) teaching load per lecturer
                        $lecDaySks = 0;
                        $lecSessionSks = 0;
                        foreach ($codes as $code) {
                            $lecDaySks = max($lecDaySks, $lecturerDailySks[$code][$day] ?? 0);
                            $lecSessionSks = max($lecSessionSks, $lecturerSessionSks[$code][$sessionKey] ?? 0);
                        }

                        // 3. FR-G9: Total SKS of the entire matrix on this day & session
                        $matDaySks = $matrixDailySks[$day] ?? 0;
                        $matSessionSks = $matrixSessionSks[$sessionKey] ?? 0;

                        // 4. FR-G7: How many times assigned lecturer(s) have already used this room (0 is best!)
                        $roomUseCount = 0;
                        foreach ($codes as $code) {
                            $roomUseCount += ($lecturerRoomUses[$code][$room] ?? 0);
                        }

                        // 5. FR-G10: Earliest Pos within the balanced session, keep dedicated labs prioritized, then balance global room usage, then preferred room order
                        $isRegularRoom = ($room >= 1 && $room <= 22) || $room === 42 || $room === 43;
                        $roomBucket = $isRegularRoom ? 1 : 0;
                        $globalRoomUse = $roomTotalUses[$room] ?? 0;
                        $scoreTuple = [$lecDaySks, $lecSessionSks, $matDaySks, $matSessionSks, $roomUseCount, $pos, $roomBucket, $globalRoomUse, (int) $rIdx];

                        if ($bestScore === null || $this->compareTuples($scoreTuple, $bestScore) < 0) {
                            $bestScore = $scoreTuple;
                            $bestCandidate = [
                                'day' => $day,
                                'room' => $room,
                                'pos' => $pos,
                                'len' => $sks,
                            ];
                        }
                    }
                }
            }

            if ($bestCandidate === null) {
                $parkedReasons[$mk->id] = 'Tidak ada slot ruang yang bebas bentrok pada jam ketersediaan dosen & kelompok mahasiswa.';
                $overflowCount++;

                continue;
            }

            $placements[$mk->id] = $bestCandidate;
            $bDay = $bestCandidate['day'];
            $bRoom = $bestCandidate['room'];
            $bPos = $bestCandidate['pos'];
            $bEnd = $bPos + $sks - 1;

            for ($p = $bPos; $p <= $bEnd; $p++) {
                $roomBusy[$bDay][$bRoom][$p] = true;
                $cohortBusy[$cohort][$bDay][$p] = true;
                foreach ($codes as $code) {
                    $lecturerBusy[$code][$bDay][$p] = true;
                }
            }

            $chosenSession = $bPos <= TimeSlotCalculator::getMorningMaxPos($bDay, $settings) ? 'pagi' : 'siang';
            $matrixDailySks[$bDay] = ($matrixDailySks[$bDay] ?? 0) + $sks;
            $matrixSessionSks[$chosenSession] = ($matrixSessionSks[$chosenSession] ?? 0) + $sks;
            $roomTotalUses[$bRoom] = ($roomTotalUses[$bRoom] ?? 0) + 1;
            foreach ($codes as $code) {
                $lecturerDailySks[$code][$bDay] = ($lecturerDailySks[$code][$bDay] ?? 0) + $sks;
                $lecturerSessionSks[$code][$chosenSession] = ($lecturerSessionSks[$code][$chosenSession] ?? 0) + $sks;
                $lecturerRoomUses[$code][$bRoom] = ($lecturerRoomUses[$code][$bRoom] ?? 0) + 1;
            }
        }

        // Persist inside a DB transaction
        DB::transaction(function () use ($allCourses, $placements, $parkedReasons, $resolvedModes): void {
            JadwalSegmen::query()->delete();

            foreach ($allCourses as $mk) {
                $activeMode = $resolvedModes[$mk->id] ?? ($mk->active_dosen_mode ?: 'both');
                if (isset($placements[$mk->id])) {
                    $pl = $placements[$mk->id];
                    $mk->update([
                        'active_dosen_mode' => $activeMode,
                        'parked_reason' => null,
                    ]);
                    JadwalSegmen::query()->create([
                        'mata_kuliah_id' => $mk->id,
                        'segmen_ke' => 1,
                        'hari' => $pl['day'],
                        'ruangan_id' => $pl['room'],
                        'pos_awal' => $pl['pos'],
                        'panjang' => $pl['len'],
                    ]);
                } else {
                    $mk->update([
                        'active_dosen_mode' => $activeMode,
                        'parked_reason' => $parkedReasons[$mk->id] ?? 'Belum terjadwal',
                    ]);
                }
            }
        });

        // Build audit report (FR-G6 & FR-G11)
        $audit = $this->buildAuditReport(
            count($placements),
            $onlineCount,
            $zeroSksCount,
            $overflowCount,
            $lecturers,
            $lecturerDailySks,
            $lecturerRoomUses,
            $matrixDailySks
        );

        $settings->update(['last_audit' => $audit]);

        return $audit;
    }

    /**
     * @param  Collection<string, Dosen>  $lecturers
     * @param  array<string, array<string, int>>  $lecturerDailySks
     * @param  array<string, array<int, int>>  $lecturerRoomUses
     * @param  array<string, int>  $matrixDailySks
     * @return array<string, mixed>
     */
    private function buildAuditReport(
        int $scheduledCount,
        int $onlineCount,
        int $zeroSksCount,
        int $overflowCount,
        Collection $lecturers,
        array $lecturerDailySks,
        array $lecturerRoomUses,
        array $matrixDailySks
    ): array {
        $lecturerDiffs = [];
        $maxDiffOverall = 0;
        $singleRoomLecturersCount = 0;
        $balancingNotes = [];

        foreach ($lecturerDailySks as $code => $byDay) {
            $dosen = $lecturers->get($code);
            $allowedDays = $dosen?->ketersediaan?->hari ?? KetersediaanDosen::DEFAULT_DAYS;

            $dailyValues = [];
            foreach ($allowedDays as $d) {
                $dailyValues[$d] = (int) ($byDay[$d] ?? 0);
            }

            $roomUses = $lecturerRoomUses[$code] ?? [];
            $totalClasses = array_sum($roomUses);
            $distinctRooms = count($roomUses);

            $activeValues = array_values(array_filter($dailyValues, fn (int $v): bool => $v > 0));
            $stackedWhenEmptyDayAvailable = $totalClasses > count($activeValues) && count($activeValues) < count($allowedDays);
            $comparisonValues = ($stackedWhenEmptyDayAvailable || $activeValues === []) ? array_values($dailyValues) : $activeValues;

            $maxSks = $comparisonValues !== [] ? max($comparisonValues) : 0;
            $minSks = $comparisonValues !== [] ? min($comparisonValues) : 0;
            $diff = $maxSks - $minSks;
            $maxDiffOverall = max($maxDiffOverall, $diff);

            if ($totalClasses >= 2 && $distinctRooms === 1) {
                $singleRoomLecturersCount++;
            }

            $note = null;
            if ($totalClasses >= 2 && $diff > 3) {
                if (count($allowedDays) <= 1) {
                    $note = 'Dosen hanya mengizinkan 1 hari mengajar.';
                } else {
                    $note = 'Beban SKS menumpuk di hari tertentu karena keterbatasan slot bebas bentrok cohort.';
                }
                $balancingNotes[] = [
                    'kodeDosen' => $code,
                    'namaDosen' => $dosen?->nama ?? $code,
                    'selisihSksHarian' => $diff,
                    'alasan' => $note,
                ];
            }

            $lecturerDiffs[] = [
                'kodeDosen' => $code,
                'namaDosen' => $dosen?->nama ?? $code,
                'maxDailySks' => $maxSks,
                'minDailySks' => $minSks,
                'selisihSksHarian' => $diff,
                'totalKelasTerjadwal' => $totalClasses,
                'jumlahRuangBerbeda' => $distinctRooms,
                'catatan' => $note,
            ];
        }

        return [
            'scheduled_count' => $scheduledCount,
            'parked_count' => $onlineCount + $zeroSksCount + $overflowCount,
            'parked_breakdown' => [
                'online' => $onlineCount,
                'zero_sks' => $zeroSksCount,
                'overflow' => $overflowCount,
            ],
            'conflicts_count' => 0,
            'max_daily_sks_diff' => $maxDiffOverall,
            'single_room_lecturers_count' => $singleRoomLecturersCount,
            'matrix_daily_sks' => $matrixDailySks,
            'lecturer_metrics' => $lecturerDiffs,
            'balancing_notes' => $balancingNotes,
            'generated_at' => now()->toIso8601String(),
        ];
    }

    /**
     * @param  array<int, string>  $codes
     * @param  Collection<string, Dosen>  $lecturers
     */
    private function hasCustomSchedule(array $codes, Collection $lecturers): bool
    {
        foreach ($codes as $code) {
            if ($lecturers->get($code)?->ketersediaan?->is_custom) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, array{start: int, end: int}>  $dayWindows
     * @param  array<string, array<int, array{start: int, end: int}>>  $daySlotTimes
     */
    private function hasUsableSlotForSks(
        int $sks,
        array $dayWindows,
        array $daySlotTimes,
        PengaturanWaktu $settings
    ): bool {
        foreach ($dayWindows as $day => $timeWindow) {
            $morningMax = TimeSlotCalculator::getMorningMaxPos($day, $settings);
            $maxAutoPos = TimeSlotCalculator::getTotalPosForDay($day);
            for ($pos = 1; $pos <= $maxAutoPos; $pos++) {
                $endPos = $pos + $sks - 1;
                if ($pos <= $morningMax && $endPos > $morningMax) {
                    continue;
                }
                if ($endPos > $maxAutoPos) {
                    continue;
                }
                $slotStart = $daySlotTimes[$day][$pos]['start'] ?? 0;
                $slotEnd = $daySlotTimes[$day][$endPos]['end'] ?? 9999;
                if ($slotStart >= $timeWindow['start'] && $slotEnd <= $timeWindow['end']) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Computes per-day allowed teaching windows across assigned lecturer codes.
     *
     * @param  array<int, string>  $codes
     * @param  Collection<string, Dosen>  $lecturers
     * @return array<string, array{start: int, end: int}>
     */
    private function getAllowedDayWindowsIntersection(array $codes, Collection $lecturers): array
    {
        $days = KetersediaanDosen::DEFAULT_DAYS;
        $first = true;

        foreach ($codes as $code) {
            $k = $lecturers->get($code)?->ketersediaan;
            $lecDays = $k?->hari ?? KetersediaanDosen::DEFAULT_DAYS;
            if ($first) {
                $days = $lecDays;
                $first = false;
            } else {
                $days = array_values(array_intersect($days, $lecDays));
            }
        }

        $normalizedUpperDays = array_map(fn (string $d): string => mb_strtoupper(trim($d)), $days);
        $days = array_values(array_intersect(KetersediaanDosen::DEFAULT_DAYS, $normalizedUpperDays));

        $dayWindows = [];
        foreach ($days as $day) {
            $start = TimeSlotCalculator::timeToMinutes(KetersediaanDosen::DEFAULT_START_TIME);
            $end = TimeSlotCalculator::timeToMinutes(KetersediaanDosen::DEFAULT_END_TIME);

            foreach ($codes as $code) {
                $k = $lecturers->get($code)?->ketersediaan;
                $dayWin = $k?->getDayWindow($day) ?? [
                    'startTime' => KetersediaanDosen::DEFAULT_START_TIME,
                    'endTime' => KetersediaanDosen::DEFAULT_END_TIME,
                ];
                $start = max($start, TimeSlotCalculator::timeToMinutes($dayWin['startTime']));
                $end = min($end, TimeSlotCalculator::timeToMinutes($dayWin['endTime']));
            }

            if ($start < $end) {
                $dayWindows[$day] = ['start' => $start, 'end' => $end];
            }
        }

        return $dayWindows;
    }

    /**
     * Canonical deterministic comparator independent of database insertion order / IDs.
     *
     * @param  Collection<string, Dosen>  $lecturers
     */
    private function compareCoursesCanonically(MataKuliah $a, MataKuliah $b, Collection $lecturers): int
    {
        $aDosen1 = $a->kode_dosen_1 ? ($lecturers->get($a->kode_dosen_1)?->nama ?? $a->kode_dosen_1) : '';
        $bDosen1 = $b->kode_dosen_1 ? ($lecturers->get($b->kode_dosen_1)?->nama ?? $b->kode_dosen_1) : '';
        $aDosen2 = $a->kode_dosen_2 ? ($lecturers->get($a->kode_dosen_2)?->nama ?? $a->kode_dosen_2) : '';
        $bDosen2 = $b->kode_dosen_2 ? ($lecturers->get($b->kode_dosen_2)?->nama ?? $b->kode_dosen_2) : '';

        $pairs = [
            [CourseNormalizer::normalizeProdi((string) $a->prodi), CourseNormalizer::normalizeProdi((string) $b->prodi)],
            [(string) $a->semester, (string) $b->semester],
            [(string) $a->kode, (string) $b->kode],
            [(string) $a->nama, (string) $b->nama],
            [(string) $a->kelas, (string) $b->kelas],
            [(string) $a->kebutuhan_ruang, (string) $b->kebutuhan_ruang],
        ];

        foreach ($pairs as [$left, $right]) {
            $cmp = strnatcasecmp(trim($left), trim($right));
            if ($cmp !== 0) {
                return $cmp;
            }
        }

        if ((int) $a->sks !== (int) $b->sks) {
            return (int) $b->sks <=> (int) $a->sks;
        }

        foreach ([[$aDosen1, $bDosen1], [$aDosen2, $bDosen2]] as [$left, $right]) {
            $cmp = strnatcasecmp(trim((string) $left), trim((string) $right));
            if ($cmp !== 0) {
                return $cmp;
            }
        }

        return $a->id <=> $b->id;
    }

    /**
     * @param  array<int, int>  $a
     * @param  array<int, int>  $b
     */
    private function compareTuples(array $a, array $b): int
    {
        $count = min(count($a), count($b));
        for ($i = 0; $i < $count; $i++) {
            if ($a[$i] !== $b[$i]) {
                return $a[$i] <=> $b[$i];
            }
        }

        return 0;
    }
}
