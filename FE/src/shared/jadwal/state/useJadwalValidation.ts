import { useCallback } from 'react';
import { type RawCourseRecord } from '../courseRecords';
import {
  type CandidateSegmentInput,
  type PlacementValidationResult,
  evaluatePlacementAgainstList,
} from '../placement';
import type { JadwalState } from './useJadwalState';
import type { JadwalSelectors } from './useJadwalSelectors';

export function useJadwalValidation(
  state: JadwalState,
  selectors: JadwalSelectors,
) {
  const {
    rawDosenRef,
    rawCoursesRef,
    pengaturanWaktuRef,
    strictConflictValidation,
  } = state;
  const { roomsMap } = selectors;

  const validatePlacementAgainstList = useCallback(
    (
      targetCourse: RawCourseRecord,
      candidateSegments: CandidateSegmentInput[],
      allCoursesList: RawCourseRecord[],
      strict: boolean,
      ignoreCourseIds?: number | number[],
    ): PlacementValidationResult => {
      const currentDosenMap = new Map(
        rawDosenRef.current.map((d) => [d.kode, d]),
      );
      return evaluatePlacementAgainstList(
        targetCourse,
        candidateSegments,
        allCoursesList,
        strict,
        currentDosenMap,
        roomsMap,
        pengaturanWaktuRef.current,
        ignoreCourseIds,
      );
    },
    [pengaturanWaktuRef, rawDosenRef, roomsMap],
  );

  const validatePlacement = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      ignoreCourseIds?: number | number[],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }
      return validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        ignoreCourseIds,
      );
    },
    [rawCoursesRef, strictConflictValidation, validatePlacementAgainstList],
  );

  return { validatePlacementAgainstList, validatePlacement };
}

export type JadwalValidation = ReturnType<typeof useJadwalValidation>;
