<?php

namespace App\Modules\Penjadwalan\Services;

use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\MataKuliah\Services\CourseNormalizer;

final class CourseSyncService
{
    /**
     * Synchronize courses in place so existing IDs, PJMK tokens, and PJ assignments are preserved.
     *
     * @param  array<int, mixed>  $courses
     */
    public function syncCourses(array $courses): void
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
}
