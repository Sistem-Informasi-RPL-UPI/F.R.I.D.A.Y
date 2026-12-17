import { useCallback } from 'react';
import {
  type CandidateSegmentInput,
  type PlacementValidationResult,
} from '../placement';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';
import type { JadwalHistory } from './useJadwalHistoryController';
import type { JadwalValidation } from './useJadwalValidation';

export function useJadwalPlacementController(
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

  const placeCourse = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      confirmSplit = false,
      displacedCourseIds: number[] = [],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }

      const check = validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        displacedCourseIds,
      );

      let finalSegments = candidateSegments;
      if (!check.valid) {
        if (
          check.requiresSplitConfirm &&
          confirmSplit &&
          check.splitValid &&
          check.splitProposal
        ) {
          finalSegments = check.splitProposal;
        } else {
          return check;
        }
      }

      const displacedSet = new Set(displacedCourseIds);
      pushUndo(
        `Memindahkan MK ${target.kode} (${target.kelas})`,
        currentCourses,
      );
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseId) {
            return {
              ...c,
              segments: finalSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
          }
          if (displacedSet.has(c.id)) {
            return {
              ...c,
              segments: [],
              parkedReason: `Digantikan oleh MK ${target.kode} (${target.kelas})`,
            };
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

  const relocateAndPlace = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      relocateCourseId: number,
      relocateSegments: CandidateSegmentInput[],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      const relocateTarget = currentCourses.find(
        (c) => c.id === relocateCourseId,
      );
      if (!target || !relocateTarget) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }

      const checkPrimary = validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        [relocateCourseId],
      );
      if (!checkPrimary.valid) {
        return checkPrimary;
      }

      const simulatedList = currentCourses.map((c) =>
        c.id === courseId
          ? {
              ...c,
              segments: candidateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            }
          : c,
      );
      const checkRelocate = validatePlacementAgainstList(
        relocateTarget,
        relocateSegments,
        simulatedList,
        strictConflictValidation,
      );
      if (!checkRelocate.valid) {
        return checkRelocate;
      }

      pushUndo(
        `Relokasi MK ${relocateTarget.kode} & tempatkan MK ${target.kode}`,
        currentCourses,
      );
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseId) {
            return {
              ...c,
              segments: candidateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
          }
          if (c.id === relocateCourseId) {
            return {
              ...c,
              segments: relocateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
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

  const parkCourse = useCallback(
    (courseId: number, reason = 'Diparkir manual oleh Admin') => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) return;
      pushUndo(`Memarkir MK ${target.kode} (${target.kelas})`, currentCourses);
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? {
                ...c,
                segments: [],
                parkedReason: reason,
              }
            : c,
        ),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [
      pengaturanWaktuRef,
      rawCoursesRef,
      rawDosenRef,
      pushUndo,
      syncSnapshotToBackend,
      updateRawCourses,
    ],
  );

  return { placeCourse, relocateAndPlace, parkCourse };
}
