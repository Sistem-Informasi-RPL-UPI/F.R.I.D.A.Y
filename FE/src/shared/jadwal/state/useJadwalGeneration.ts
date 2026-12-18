import { useCallback } from 'react';
import { type ActiveDosenMode, type AuditReport } from '../types';
import { generateSchedulePlan } from '../generateSchedule';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';
import type { JadwalHistory } from './useJadwalHistoryController';

type Plan = ReturnType<typeof generateSchedulePlan>;
type Inputs = Parameters<typeof generateSchedulePlan>;

async function planInBackground(inputs: Inputs, signal: AbortSignal) {
  signal.throwIfAborted();
  if (typeof Worker === 'undefined') {
    await new Promise((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
    return generateSchedulePlan(...inputs);
  }
  const worker = new Worker(
    new URL('../generateSchedule.worker.ts', import.meta.url),
    { type: 'module' },
  );
  try {
    return await new Promise<Plan>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {
        once: true,
      });
      worker.onmessage = (event: MessageEvent<Plan>) => resolve(event.data);
      worker.onerror = worker.onmessageerror = () =>
        reject(new Error('Gagal menyusun jadwal.'));
      worker.postMessage(inputs);
    });
  } finally {
    worker.terminate();
  }
}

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
  const prepareGeneration = useCallback(() => {
    const currentCourses = rawCoursesRef.current;
    const currentDosen = rawDosenRef.current;
    const currentSettings = pengaturanWaktuRef.current;
    const inputs: Inputs = [
      currentCourses,
      currentDosen,
      currentSettings,
      dedicatedLabRouting,
    ];
    function commit({ nextCourses, audit }: Plan): AuditReport {
      if (
        rawCoursesRef.current !== currentCourses ||
        rawDosenRef.current !== currentDosen ||
        pengaturanWaktuRef.current !== currentSettings
      ) {
        throw new Error(
          'Data jadwal berubah. Silakan jalankan generator kembali.',
        );
      }
      pushUndo('Menjalankan Generator Jadwal Otomatis', currentCourses);
      updateRawCourses(nextCourses);

      setLastAudit(audit);

      syncSnapshotToBackend({
        dosen: currentDosen,
        courses: nextCourses,
        pengaturanWaktu: currentSettings,
        lastAudit: audit,
      });

      return audit;
    }
    return { inputs, commit };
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

  const generateSchedule = useCallback(() => {
    const { inputs, commit } = prepareGeneration();
    return commit(generateSchedulePlan(...inputs));
  }, [prepareGeneration]);

  const generateScheduleAsync = useCallback(
    async (signal: AbortSignal) => {
      const { inputs, commit } = prepareGeneration();
      const plan = await planInBackground(inputs, signal);
      signal.throwIfAborted();
      return commit(plan);
    },
    [prepareGeneration],
  );

  return { setCourseActiveDosenMode, generateSchedule, generateScheduleAsync };
}
