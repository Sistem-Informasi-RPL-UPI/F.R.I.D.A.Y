import { useCallback } from 'react';
import { type ActiveDosenMode, type AuditReport } from '../types';
import { generateSchedulePlan } from '../generateSchedule';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';
import type { JadwalHistory } from './useJadwalHistoryController';

export function useJadwalGeneration(
  state: JadwalState,
  sync: JadwalSync,
  history: JadwalHistory,
) {
  const {
    rawDosenRef,
    rawCoursesRef,
    pengaturanWaktuRef,
    updateRawCourses,
    setLastAudit,
    dedicatedLabRouting,
  } = state;
  const { syncSnapshotToBackend } = sync;
  const { pushUndo } = history;

  const setCourseActiveDosenMode = useCallback(
    (courseId: number, mode: ActiveDosenMode) => {
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id !== courseId) return c;
          const nextReason =
            mode !== 'both' &&
            c.segments.length === 0 &&
            c.parkedReason?.includes('Irisan hari/jam')
              ? 'Belum terjadwal'
              : c.parkedReason;
          return {
            ...c,
            activeDosenMode: mode,
            parkedReason: nextReason,
          };
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [pengaturanWaktuRef, rawDosenRef, syncSnapshotToBackend, updateRawCourses],
  );

  /**
   * PRD Section 6.4 (FR-G1..FR-G11):
   * Stage 1: Ruang Kelas Biasa -> Rooms 1..22
   * Stage 2: Laboratorium Praktikum -> Remaining slots in Rooms 1..22
   * Rooms 23..37 left empty. Online & 0 SKS parked. Never splits across break.
   * Soft constraints: daily SKS balancing per lecturer (target diff <= 2 SKS), matrix daily SKS balance, room variety per lecturer.
   */
  const generateSchedule = useCallback((): AuditReport => {
    const currentCourses = rawCoursesRef.current;
    const currentDosen = rawDosenRef.current;
    const currentSettings = pengaturanWaktuRef.current;
    pushUndo('Menjalankan Generator Jadwal Otomatis', currentCourses);
    const { nextCourses, audit } = generateSchedulePlan(
      currentCourses,
      currentDosen,
      currentSettings,
      dedicatedLabRouting,
    );
    updateRawCourses(nextCourses);

    setLastAudit(audit);

    syncSnapshotToBackend({
      dosen: currentDosen,
      courses: nextCourses,
      pengaturanWaktu: currentSettings,
      lastAudit: audit,
    });

    return audit;
  }, [
    pengaturanWaktuRef,
    rawCoursesRef,
    rawDosenRef,
    setLastAudit,
    dedicatedLabRouting,
    pushUndo,
    syncSnapshotToBackend,
    updateRawCourses,
  ]);

  return { setCourseActiveDosenMode, generateSchedule };
}
