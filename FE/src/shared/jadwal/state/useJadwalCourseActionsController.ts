import { useCallback } from 'react';
import {
  matchDosenByCodeOrName,
  normalizeKodeDosen,
  WORK_DAYS,
} from '../types';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';

export function useJadwalCourseActionsController(
  state: JadwalState,
  sync: JadwalSync,
) {
  const {
    rawDosenRef,
    pengaturanWaktuRef,
    updateRawDosen,
    updateRawCourses,
    setLastAudit,
    setUploadedFiles,
  } = state;
  const { syncSnapshotToBackend } = sync;

  const mapPendingCourseLecturers = useCallback(
    (
      courseId: number,
      input: { kodeDosen1: string; kodeDosen2?: string | null },
    ) => {
      const d1 = normalizeKodeDosen(input.kodeDosen1);
      const d2 = input.kodeDosen2?.trim()
        ? normalizeKodeDosen(input.kodeDosen2)
        : null;

      const currentDosen = rawDosenRef.current;
      if (!d1 || !currentDosen.some((d) => d.kode === d1)) {
        return { ok: false, error: 'Pilih Dosen 1 yang terdaftar.' };
      }
      if (d2 && d1 === d2) {
        return { ok: false, error: 'Dosen 1 dan Dosen 2 tidak boleh sama.' };
      }
      if (d2 && !currentDosen.some((d) => d.kode === d2)) {
        return { ok: false, error: 'Pilih Dosen 2 yang terdaftar.' };
      }

      const nextCourses = updateRawCourses((prev) =>
        prev.map((mk) =>
          mk.id === courseId
            ? {
                ...mk,
                kodeDosen1: d1,
                kodeDosen2: d2,
                rawDosen1: null,
                rawDosen2: null,
                statusAntrean: 'ready' as const,
              }
            : mk,
        ),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
      return { ok: true };
    },
    [pengaturanWaktuRef, rawDosenRef, syncSnapshotToBackend, updateRawCourses],
  );

  const autoRegisterAllPendingLecturers = useCallback(() => {
    const nextDosen = [...rawDosenRef.current];
    const usedCodes = new Set(nextDosen.map((d) => d.kode.toUpperCase()));
    let seq = nextDosen.length + 1;
    let registeredLecturersCount = 0;

    function ensureLecturerRegistered(rawText: string | null): string | null {
      const clean = (rawText ?? '').trim();
      if (!clean || clean === '-' || clean === 'Dosen 1 kosong') return null;

      const existing = matchDosenByCodeOrName(clean, nextDosen);
      if (existing) return existing.kode;

      // Check if rawText starts with a code like "DSN015 - Nama" or "D015 Nama"
      const codePrefixMatch = /^([A-Z]{1,6}\d{1,5})\s*[-–:]?\s*(.+)$/i.exec(
        clean,
      );
      let kode = codePrefixMatch?.[1]?.toUpperCase() ?? '';
      const nama = codePrefixMatch?.[2]?.trim() || clean;

      if (!kode || usedCodes.has(kode)) {
        do {
          kode = `DSN${String(seq++).padStart(3, '0')}`;
        } while (usedCodes.has(kode));
      }

      usedCodes.add(kode);
      registeredLecturersCount++;
      nextDosen.push({
        kode,
        nama,
        status: 'Dosen Tetap',
        ketersediaan: {
          kodeDosen: kode,
          hari: [...WORK_DAYS],
          startTime: '07:00',
          endTime: '18:00',
          isCustom: false,
        },
      });
      return kode;
    }

    let resolvedCoursesCount = 0;
    const syncedDosen = updateRawDosen(nextDosen);
    const nextCourses = updateRawCourses((prev) =>
      prev.map((mk) => {
        if (mk.statusAntrean !== 'pending_dosen') return mk;
        const kode1 =
          mk.kodeDosen1 ??
          ensureLecturerRegistered(mk.rawDosen1) ??
          nextDosen[0]?.kode ??
          null;
        const kode2 =
          mk.kodeDosen2 ??
          (mk.rawDosen2 ? ensureLecturerRegistered(mk.rawDosen2) : null);

        if (kode1) {
          resolvedCoursesCount++;
          return {
            ...mk,
            kodeDosen1: kode1,
            kodeDosen2: kode2 && kode2 !== kode1 ? kode2 : null,
            rawDosen1: null,
            rawDosen2: null,
            statusAntrean: 'ready' as const,
          };
        }
        return mk;
      }),
    );

    if (registeredLecturersCount > 0) {
      updateRawDosen(nextDosen);
    }

    syncSnapshotToBackend({
      dosen: registeredLecturersCount > 0 ? nextDosen : syncedDosen,
      courses: nextCourses,
      pengaturanWaktu: pengaturanWaktuRef.current,
    });

    return {
      registeredLecturersCount,
      resolvedCoursesCount,
    };
  }, [
    pengaturanWaktuRef,
    rawDosenRef,
    syncSnapshotToBackend,
    updateRawCourses,
    updateRawDosen,
  ]);

  const deleteCourse = useCallback(
    (courseId: number) => {
      const nextCourses = updateRawCourses((prev) =>
        prev.filter((c) => c.id !== courseId),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [pengaturanWaktuRef, rawDosenRef, syncSnapshotToBackend, updateRawCourses],
  );

  const clearAllCourses = useCallback(() => {
    updateRawCourses([]);
    setUploadedFiles([]);
    setLastAudit(null);
    syncSnapshotToBackend({
      dosen: rawDosenRef.current,
      courses: [],
      pengaturanWaktu: pengaturanWaktuRef.current,
      lastAudit: null,
    });
  }, [
    pengaturanWaktuRef,
    rawDosenRef,
    setLastAudit,
    setUploadedFiles,
    syncSnapshotToBackend,
    updateRawCourses,
  ]);

  return {
    mapPendingCourseLecturers,
    autoRegisterAllPendingLecturers,
    deleteCourse,
    clearAllCourses,
  };
}
