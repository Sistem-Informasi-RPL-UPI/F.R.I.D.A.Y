import { useCallback } from 'react';
import { type CandidateSegmentInput } from '../placement';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';
import type { JadwalHistory } from './useJadwalHistoryController';
import type { JadwalValidation } from './useJadwalValidation';

export function useJadwalSwap(
  state: JadwalState,
  sync: JadwalSync,
  history: JadwalHistory,
  validation: JadwalValidation,
) {
  const {
    rawDosenRef,
    rawCoursesRef,
    pengaturanWaktuRef,
    updateRawCourses,
    strictConflictValidation,
  } = state;
  const { syncSnapshotToBackend } = sync;
  const { pushUndo } = history;
  const { validatePlacementAgainstList } = validation;

  const swapCourses = useCallback(
    (
      courseIdA: number,
      courseIdB: number,
    ): { valid: boolean; reason: string | null } => {
      const currentCourses = rawCoursesRef.current;
      const courseA = currentCourses.find((c) => c.id === courseIdA);
      const courseB = currentCourses.find((c) => c.id === courseIdB);
      if (!courseA || !courseB) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }
      if (courseA.segments.length > 1 || courseB.segments.length > 1) {
        return {
          valid: false,
          reason:
            'Swap dengan mata kuliah terpecah (di jam istirahat) tidak diizinkan.',
        };
      }
      const segA = courseA.segments[0];
      const segB = courseB.segments[0];
      if (!segA || !segB) {
        return {
          valid: false,
          reason:
            'Kedua mata kuliah harus berada di matriks ruangan untuk ditukar.',
        };
      }
      if (
        segA.pos === 0 ||
        segB.pos === 0 ||
        segA.includeBreak ||
        segB.includeBreak
      ) {
        return {
          valid: false,
          reason:
            'Swap langsung pada mata kuliah yang menabrak jam istirahat tidak diizinkan. Pindahkan salah satu kartu terlebih dahulu.',
        };
      }

      const nextForA: CandidateSegmentInput[] = [
        {
          day: segB.day,
          room: segB.room,
          pos: segB.pos,
          len: Math.max(1, courseA.sks),
        },
      ];
      const nextForB: CandidateSegmentInput[] = [
        {
          day: segA.day,
          room: segA.room,
          pos: segA.pos,
          len: Math.max(1, courseB.sks),
        },
      ];

      const checkA = validatePlacementAgainstList(
        courseA,
        nextForA,
        currentCourses,
        strictConflictValidation,
        courseB.id,
      );
      if (!checkA.valid) {
        return {
          valid: false,
          reason: `Swap ditolak untuk MK ${courseA.kode}: ${checkA.reason ?? 'Konflik jadwal.'}`,
        };
      }

      const checkB = validatePlacementAgainstList(
        courseB,
        nextForB,
        currentCourses,
        strictConflictValidation,
        courseA.id,
      );
      if (!checkB.valid) {
        return {
          valid: false,
          reason: `Swap ditolak untuk MK ${courseB.kode}: ${checkB.reason ?? 'Konflik jadwal.'}`,
        };
      }

      pushUndo(
        `Menukar jadwal MK ${courseA.kode} dengan ${courseB.kode}`,
        currentCourses,
      );

      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseA.id) {
            return { ...c, segments: nextForA, parkedReason: null };
          }
          if (c.id === courseB.id) {
            return { ...c, segments: nextForB, parkedReason: null };
          }
          return c;
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });

      return { valid: true, reason: null };
    },
    [
      pengaturanWaktuRef,
      rawCoursesRef,
      rawDosenRef,
      pushUndo,
      strictConflictValidation,
      syncSnapshotToBackend,
      updateRawCourses,
      validatePlacementAgainstList,
    ],
  );

  return { swapCourses };
}
