import { useCallback } from 'react';
import {
  generatePjmkToken,
  isValidPjmkToken,
  normalizeDecimalText,
  normalizeKodeDosen,
  normalizeProdi,
  normalizeSks,
  splitCombinedClasses,
  type KebutuhanRuang,
} from '../types';
import { type RawCourseRecord } from '../courseRecords';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';

export function useJadwalManualCourse(state: JadwalState, sync: JadwalSync) {
  const { rawDosenRef, rawCoursesRef, pengaturanWaktuRef, updateRawCourses } =
    state;
  const { syncSnapshotToBackend } = sync;

  const addManualCourse = useCallback(
    (input: {
      prodi: string;
      kode: string;
      nama: string;
      sks: number;
      semester: string;
      kelas: string;
      kodeDosen1: string;
      kodeDosen2?: string | null;
      kebutuhanRuang: KebutuhanRuang;
    }) => {
      const prodi = normalizeProdi(input.prodi);
      const kode = input.kode.trim().toUpperCase();
      const nama = input.nama.trim();
      const sks = normalizeSks(input.sks);
      const semester = normalizeDecimalText(input.semester || '1');
      const kodeDosen1 = normalizeKodeDosen(input.kodeDosen1);
      const kodeDosen2 = input.kodeDosen2?.trim()
        ? normalizeKodeDosen(input.kodeDosen2)
        : null;

      if (!kode || !nama || !semester || !kodeDosen1) {
        return {
          ok: false,
          error: 'Semua field wajib (termasuk Dosen 1) harus diisi.',
          createdCount: 0,
        };
      }
      if (kodeDosen2 && kodeDosen1 === kodeDosen2) {
        return {
          ok: false,
          error: 'Dosen 1 dan Dosen 2 tidak boleh sama.',
          createdCount: 0,
        };
      }
      const currentDosen = rawDosenRef.current;
      const currentCourses = rawCoursesRef.current;
      if (!currentDosen.some((d) => d.kode === kodeDosen1)) {
        return {
          ok: false,
          error: `Kode dosen ${kodeDosen1} tidak ditemukan di Data Dosen.`,
          createdCount: 0,
        };
      }
      if (kodeDosen2 && !currentDosen.some((d) => d.kode === kodeDosen2)) {
        return {
          ok: false,
          error: `Kode dosen ${kodeDosen2} tidak ditemukan di Data Dosen.`,
          createdCount: 0,
        };
      }

      const splitClasses = splitCombinedClasses(input.kelas);
      let nextId =
        currentCourses.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const usedTokens = new Set(
        currentCourses
          .map((c) => c.pjmkToken)
          .filter((t) => isValidPjmkToken(t)),
      );
      const toAdd: RawCourseRecord[] = [];

      for (const kelas of splitClasses) {
        const dup = currentCourses.some(
          (c) =>
            c.prodi.toUpperCase() === prodi.toUpperCase() &&
            c.kode.toUpperCase() === kode &&
            c.semester === semester &&
            c.kelas.toUpperCase() === kelas.toUpperCase(),
        );
        if (dup) {
          return {
            ok: false,
            error: `Mata kuliah ${kode} (${prodi} Semester ${semester} Kelas ${kelas}) sudah ada di antrean.`,
            createdCount: 0,
          };
        }

        let parkedReason: string | null = null;
        if (input.kebutuhanRuang === 'Online') {
          parkedReason = 'Mata kuliah Online/Daring';
        } else if (sks === 0) {
          parkedReason = 'Mata kuliah 0 SKS';
        }

        const pjmkToken = generatePjmkToken(usedTokens);
        usedTokens.add(pjmkToken);

        toAdd.push({
          id: nextId++,
          prodi,
          kode,
          nama,
          sks,
          semester,
          kelas,
          kodeDosen1,
          kodeDosen2,
          rawDosen1: null,
          rawDosen2: null,
          kebutuhanRuang: input.kebutuhanRuang,
          statusAntrean: 'ready',
          segments: [],
          parkedReason,
          sourceFile: 'Input Manual',
          pjmkToken,
        });
      }

      const nextCourses = updateRawCourses((prev) => [...prev, ...toAdd]);
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
      return { ok: true, createdCount: toAdd.length };
    },
    [
      pengaturanWaktuRef,
      rawCoursesRef,
      rawDosenRef,
      syncSnapshotToBackend,
      updateRawCourses,
    ],
  );

  return { addManualCourse };
}
