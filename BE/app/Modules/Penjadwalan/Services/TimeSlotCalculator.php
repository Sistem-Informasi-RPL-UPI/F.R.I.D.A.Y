<?php

namespace App\Modules\Penjadwalan\Services;

use App\Modules\Academic\Models\TimeSlot;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Ruangan\Models\Ruangan;
use Illuminate\Support\Collection;

class TimeSlotCalculator
{
    public const DAYS = ['SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT'];

    public const DAY_MAP = [
        1 => 'SENIN',
        2 => 'SELASA',
        3 => 'RABU',
        4 => 'KAMIS',
        5 => 'JUMAT',
        6 => 'SABTU',
    ];

    public const MORNING_MAX_POS = 6;

    public const TOTAL_POS = 12;

    public const FRIDAY_TOTAL_POS = 11;

    public const KBK_ROOM_MIN = 38;

    public const KBK_ROOM_MAX = 42;

    public const KBK_START_TIME = '19:00';

    public const KBK_POS_START = 13;

    public const KBK_POS_COUNT = 3;

    public const KBK_POS_END = 15;

    public static function isKbkRoom(int $roomId): bool
    {
        return $roomId >= self::KBK_ROOM_MIN && $roomId <= self::KBK_ROOM_MAX;
    }

    public static function isKbkPos(int $pos): bool
    {
        return $pos >= self::KBK_POS_START && $pos <= self::KBK_POS_END;
    }

    /**
     * Builds the 3 KBK night online slots (Pos 13..15, starting 19:00).
     *
     * @return array<int, array{pos: int, isBreak: bool, startTime: string, endTime: string, label: string, session: string}>
     */
    public static function buildKbkNightSlots(PengaturanWaktu $settings): array
    {
        $durasi = max(15, min(120, (int) $settings->durasi_sks));
        $slots = [];
        $cursor = self::timeToMinutes(self::KBK_START_TIME);

        for ($i = 0; $i < self::KBK_POS_COUNT; $i++) {
            $pos = self::KBK_POS_START + $i;
            $start = self::minutesToTime($cursor);
            $end = self::minutesToTime($cursor + $durasi);
            $slots[] = [
                'pos' => $pos,
                'isBreak' => false,
                'startTime' => $start,
                'endTime' => $end,
                'label' => "{$start} - {$end}",
                'session' => 'malam',
            ];
            $cursor += $durasi;
        }

        return $slots;
    }

    public static function getTotalPosForDay(string $day): int
    {
        return mb_strtoupper(trim($day)) === 'JUMAT' ? self::FRIDAY_TOTAL_POS : self::TOTAL_POS;
    }

    public static function timeToMinutes(string $hhmm): int
    {
        $clean = str_replace('.', ':', trim($hhmm));
        $parts = explode(':', $clean);
        $h = (int) ($parts[0] ?? 7);
        $m = (int) ($parts[1] ?? 0);

        return ($h * 60) + $m;
    }

    public static function minutesToTime(int $minutes): string
    {
        $h = (int) floor($minutes / 60);
        $m = $minutes % 60;

        return sprintf('%02d:%02d', $h, $m);
    }

    /**
     * Computes how many morning Pos fit before break for a given day.
     */
    public static function getMorningMaxPos(string $day, PengaturanWaktu $settings): int
    {
        $dayUpper = mb_strtoupper(trim($day));
        $durasi = max(15, min(120, (int) $settings->durasi_sks));
        $isFriday = $dayUpper === 'JUMAT';
        $rawBreakStart = trim((string) ($isFriday ? $settings->istirahat_mulai_jumat : $settings->istirahat_mulai));

        if ($rawBreakStart === '') {
            return self::MORNING_MAX_POS;
        }

        $morningStart = self::timeToMinutes($isFriday ? $settings->mulai_pagi_jumat : $settings->mulai_pagi);
        $breakStartMin = self::timeToMinutes($rawBreakStart);
        $span = $breakStartMin - $morningStart;

        return max(1, min(self::getTotalPosForDay($dayUpper) - 1, (int) floor($span / $durasi)));
    }

    /**
     * Builds all slot rows (Pos 1..morningMax, Break row, Pos morningMax+1..totalPos) for a given day.
     *
     * @return array<int, array{pos: int|null, isBreak: bool, startTime: string, endTime: string, label: string, session: string}>
     */
    public static function buildDaySlots(string $day, PengaturanWaktu $settings): array
    {
        $dayUpper = mb_strtoupper(trim($day));
        $durasi = max(15, min(120, (int) $settings->durasi_sks));
        $isFriday = $dayUpper === 'JUMAT';

        $morningStart = self::timeToMinutes($isFriday ? $settings->mulai_pagi_jumat : $settings->mulai_pagi);
        $morningMax = self::getMorningMaxPos($dayUpper, $settings);
        $totalPos = self::getTotalPosForDay($dayUpper);
        $slots = [];

        $cursor = $morningStart;
        for ($pos = 1; $pos <= $morningMax; $pos++) {
            $start = self::minutesToTime($cursor);
            $end = self::minutesToTime($cursor + $durasi);
            $slots[] = [
                'pos' => $pos,
                'isBreak' => false,
                'startTime' => $start,
                'endTime' => $end,
                'label' => "{$start} - {$end}",
                'session' => 'pagi',
            ];
            $cursor += $durasi;
        }

        if ($isFriday) {
            $rawFriBreak = trim((string) ($settings->istirahat_mulai_jumat ?? ''));
            $breakStartMin = $rawFriBreak !== ''
                ? max($cursor, self::timeToMinutes($rawFriBreak))
                : $cursor;
            $breakEndMin = max($breakStartMin, self::timeToMinutes($settings->mulai_siang_jumat));
        } else {
            $rawBreakStart = trim((string) ($settings->istirahat_mulai ?? ''));
            $rawBreakEnd = trim((string) ($settings->istirahat_selesai ?? ''));
            $breakStartMin = $rawBreakStart !== ''
                ? max($cursor, self::timeToMinutes($rawBreakStart))
                : $cursor;
            $breakEndMin = $rawBreakEnd !== ''
                ? max($breakStartMin, self::timeToMinutes($rawBreakEnd))
                : ($breakStartMin + max(15, (int) $settings->istirahat));
        }

        $breakStart = self::minutesToTime($breakStartMin);
        $breakEnd = self::minutesToTime($breakEndMin);
        $slots[] = [
            'pos' => null,
            'isBreak' => true,
            'startTime' => $breakStart,
            'endTime' => $breakEnd,
            'label' => "{$breakStart} - {$breakEnd}",
            'session' => 'istirahat',
        ];

        $cursor = $breakEndMin;
        for ($pos = $morningMax + 1; $pos <= $totalPos; $pos++) {
            $start = self::minutesToTime($cursor);
            $end = self::minutesToTime($cursor + $durasi);
            $slots[] = [
                'pos' => $pos,
                'isBreak' => false,
                'startTime' => $start,
                'endTime' => $end,
                'label' => "{$start} - {$end}",
                'session' => 'siang',
            ];
            $cursor += $durasi;
        }

        return $slots;
    }

    /**
     * Synchronize the academic `time_slots` table with the active PengaturanWaktu settings.
     */
    public static function syncTimeSlots(?PengaturanWaktu $settings = null): void
    {
        $resolvedSettings = $settings ?? PengaturanWaktu::current();

        foreach (self::DAY_MAP as $dayOfWeek => $dayName) {
            $slots = self::buildDaySlots($dayName, $resolvedSettings);

            foreach ($slots as $index => $slot) {
                $slotOrder = $index + 1;
                $isBreak = (bool) $slot['isBreak'];
                $label = $isBreak
                    ? "Istirahat {$slot['startTime']} - {$slot['endTime']}"
                    : "{$slot['startTime']} - {$slot['endTime']}";

                TimeSlot::query()->updateOrCreate(
                    [
                        'day_of_week' => $dayOfWeek,
                        'slot_order' => $slotOrder,
                    ],
                    [
                        'start_time' => $slot['startTime'].':00',
                        'end_time' => $slot['endTime'].':00',
                        'label' => $label,
                        'is_break' => $isBreak,
                        'is_active' => true,
                    ],
                );
            }

            TimeSlot::query()
                ->where('day_of_week', $dayOfWeek)
                ->where('slot_order', '>', count($slots))
                ->update(['is_active' => false]);
        }
    }

    /**
     * Resolves visual row span of a segment (supporting Pos 0 = Break row and includeBreak segments).
     *
     * @return array{slots: array<int, array<string, mixed>>, morningMax: int, startIdx: int, endIdx: int, valid: bool, occupiedSlots: array<int, array<string, mixed>>}
     */
    public static function getSegmentVisualSpan(
        string $day,
        int $posAwal,
        int $panjang,
        bool $includeBreak,
        PengaturanWaktu $settings
    ): array {
        $dayUpper = mb_strtoupper(trim($day));
        $safeLen = max(1, $panjang);

        if (self::isKbkPos($posAwal)) {
            $slots = self::buildKbkNightSlots($settings);
            $startIdx = $posAwal - self::KBK_POS_START;
            $endIdx = $startIdx + $safeLen - 1;
            $valid = $startIdx >= 0 && $panjang >= 1 && $endIdx < count($slots);

            return [
                'slots' => $slots,
                'morningMax' => -1,
                'startIdx' => $startIdx,
                'endIdx' => $endIdx,
                'valid' => $valid,
                'occupiedSlots' => $valid ? array_slice($slots, $startIdx, $safeLen) : [],
            ];
        }

        $slots = self::buildDaySlots($dayUpper, $settings);
        $morningMax = self::getMorningMaxPos($dayUpper, $settings);
        $totalPos = self::getTotalPosForDay($dayUpper);

        $startIdx = -1;
        if ($posAwal === 0) {
            $startIdx = $morningMax;
        } elseif ($posAwal >= 1 && $posAwal <= $morningMax) {
            $startIdx = $posAwal - 1;
        } elseif ($posAwal > $morningMax && $posAwal <= $totalPos) {
            $startIdx = $posAwal;
        }

        $endIdx = $startIdx >= 0 ? ($startIdx + $safeLen - 1) : -1;
        $touchesBreak = $startIdx <= $morningMax && $endIdx >= $morningMax;
        $inBounds = $startIdx >= 0 && $panjang >= 1 && $endIdx < count($slots);
        $valid = $inBounds && ($includeBreak || ! $touchesBreak);
        $occupiedSlots = $valid ? array_slice($slots, $startIdx, $safeLen) : [];

        return [
            'slots' => $slots,
            'morningMax' => $morningMax,
            'startIdx' => $startIdx,
            'endIdx' => $endIdx,
            'valid' => $valid,
            'occupiedSlots' => $occupiedSlots,
        ];
    }

    /**
     * @return array{startTime: string, endTime: string, label: string}
     */
    public static function getSegmentTimeRange(
        string $day,
        int $posAwal,
        int $panjang,
        PengaturanWaktu $settings,
        bool $includeBreak = false
    ): array {
        if (self::isKbkPos($posAwal)) {
            $span = self::getSegmentVisualSpan($day, $posAwal, $panjang, false, $settings);
            if ($span['startIdx'] >= 0 && $span['startIdx'] < count($span['slots'])) {
                $first = $span['slots'][$span['startIdx']] ?? null;
                $lastIdx = min(count($span['slots']) - 1, $span['endIdx']);
                $last = $span['slots'][$lastIdx] ?? $first;
                $start = $first['startTime'] ?? self::KBK_START_TIME;
                $end = $last['endTime'] ?? '21:30';

                return [
                    'startTime' => $start,
                    'endTime' => $end,
                    'label' => "{$start} - {$end}",
                ];
            }
        }

        if ($includeBreak || $posAwal === 0) {
            $span = self::getSegmentVisualSpan($day, $posAwal, $panjang, true, $settings);
            if ($span['startIdx'] >= 0 && $span['startIdx'] < count($span['slots'])) {
                $first = $span['slots'][$span['startIdx']] ?? null;
                $lastIdx = min(count($span['slots']) - 1, $span['endIdx']);
                $last = $span['slots'][$lastIdx] ?? $first;
                $start = $first['startTime'] ?? '07:00';
                $end = $last['endTime'] ?? '08:40';

                return [
                    'startTime' => $start,
                    'endTime' => $end,
                    'label' => "{$start} - {$end}",
                ];
            }
        }

        $daySlots = collect(self::buildDaySlots($day, $settings))
            ->where('isBreak', false)
            ->keyBy('pos');

        $first = $daySlots->get($posAwal);
        $lastPos = $posAwal + max(1, $panjang) - 1;
        $last = $daySlots->get($lastPos) ?? $first;

        $start = $first['startTime'] ?? '07:00';
        $end = $last['endTime'] ?? '08:40';

        return [
            'startTime' => $start,
            'endTime' => $end,
            'label' => "{$start} - {$end}",
        ];
    }

    /**
     * @param  Collection<string, Dosen>  $lecturers
     * @param  Collection<int, Ruangan>  $rooms
     * @return array<string, mixed>
     */
    public static function formatCourse(
        MataKuliah $mk,
        Collection $lecturers,
        Collection $rooms,
        PengaturanWaktu $settings,
        bool $includePjmkToken = false,
    ): array {
        $segs = $mk->segments->sortBy('segmen_ke')->values();
        $isSplit = $segs->count() > 1;
        $totalSegs = $segs->count();

        $formattedSegments = $segs->map(function (JadwalSegmen $seg, int $idx) use ($rooms, $settings, $isSplit, $totalSegs): array {
            $includeBreak = (bool) $seg->include_break;
            $timeRange = self::getSegmentTimeRange($seg->hari, $seg->pos_awal, $seg->panjang, $settings, $includeBreak);
            $room = $rooms->get($seg->ruangan_id);
            $isKbk = self::isKbkRoom((int) $seg->ruangan_id);
            $kbkIdx = (int) $seg->ruangan_id - self::KBK_ROOM_MIN + 1;

            return [
                'id' => $seg->id,
                'segmenKe' => $idx + 1,
                'badgeLabel' => $isSplit ? sprintf('(%d/%d)', $idx + 1, $totalSegs) : null,
                'day' => $seg->hari,
                'room' => $seg->ruangan_id,
                'roomKode' => $room?->kode ?? ($isKbk ? "KBK-OL-{$kbkIdx}" : "R-{$seg->ruangan_id}"),
                'roomLabel' => $room?->label ?? ($isKbk ? "KBK Online {$kbkIdx}" : 'Ruang Kelas'),
                'gedung' => $room?->gedung ?? ($isKbk ? 'KBK Malam Online' : 'Gedung B'),
                'pos' => $seg->pos_awal,
                'len' => $seg->panjang,
                'includeBreak' => $includeBreak,
                'startTime' => $timeRange['startTime'],
                'endTime' => $timeRange['endTime'],
                'timeDisplay' => $timeRange['label'],
            ];
        })->all();

        $d1 = $mk->kode_dosen_1 ? $lecturers->get($mk->kode_dosen_1) : null;
        $d2 = $mk->kode_dosen_2 ? $lecturers->get($mk->kode_dosen_2) : null;

        if ($mk->status_antrean === 'pending_dosen') {
            $status = 'Dosen Belum Terdaftar';
        } elseif ($isSplit) {
            $status = 'Terpisah';
        } elseif (count($formattedSegments) === 1) {
            $status = 'Terjadwal';
        } elseif ($mk->kebutuhan_ruang === 'Online') {
            $status = 'Online';
        } else {
            $status = 'Diparkir';
        }

        $sksDisplay = (string) $mk->sks;
        if ($isSplit) {
            $parts = array_map(fn (array $s): int => (int) $s['len'], $formattedSegments);
            $sksDisplay = sprintf('%d (%s)', $mk->sks, implode('+', $parts));
        }

        $timeDisplay = '-';
        $hariDisplay = '-';
        $ruangDisplay = '-';

        if ($formattedSegments !== []) {
            $hariDisplay = $formattedSegments[0]['day'];
            $ruangDisplay = $formattedSegments[0]['roomKode'];
            $timeDisplay = implode(' & ', array_map(
                fn (array $s): string => $isSplit ? "{$s['timeDisplay']} {$s['badgeLabel']}" : $s['timeDisplay'],
                $formattedSegments
            ));
        } elseif ($mk->kebutuhan_ruang === 'Online') {
            $ruangDisplay = 'Online';
            $timeDisplay = 'Daring / Online';
        }

        if ($includePjmkToken && (! is_string($mk->pjmk_token) || trim($mk->pjmk_token) === '')) {
            $mk->pjmk_token = MataKuliah::generateUniquePjmkToken();
            $mk->save();
        }

        return [
            'id' => $mk->id,
            'prodi' => $mk->prodi,
            'kode' => $mk->kode,
            'nama' => $mk->nama,
            'sks' => (int) $mk->sks,
            'sksDisplay' => $sksDisplay,
            'semester' => $mk->semester,
            'kelas' => $mk->kelas,
            'cohort' => "{$mk->prodi}|{$mk->semester}|{$mk->kelas}",
            'kodeDosen1' => $mk->kode_dosen_1,
            'kodeDosen2' => $mk->kode_dosen_2,
            'activeDosenMode' => $mk->active_dosen_mode ?: 'both',
            'rawDosen1' => $mk->raw_dosen_1,
            'rawDosen2' => $mk->raw_dosen_2,
            'dosen1' => $d1 ? [
                'kode' => $d1->kode,
                'nama' => $d1->nama,
                'status' => $d1->status,
                'display' => "{$d1->kode} {$d1->nama}",
            ] : null,
            'dosen2' => $d2 ? [
                'kode' => $d2->kode,
                'nama' => $d2->nama,
                'status' => $d2->status,
                'display' => "{$d2->kode} {$d2->nama}",
            ] : null,
            'kebutuhanRuang' => $mk->kebutuhan_ruang,
            'statusAntrean' => $mk->status_antrean,
            'status' => $status,
            'isSplit' => $isSplit,
            'segments' => $formattedSegments,
            'hariDisplay' => $hariDisplay,
            'timeDisplay' => $timeDisplay,
            'ruangDisplay' => $ruangDisplay,
            'parkedReason' => $mk->parked_reason,
            'sourceFile' => $mk->source_file,
            ...($includePjmkToken ? ['pjmkToken' => $mk->pjmk_token] : []),
        ];
    }
}
