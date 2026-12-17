import { useCallback } from 'react';
import { apiRequest } from '../../api/client';
import {
  matchDosenByCodeOrName,
  normalizeKodeDosen,
  WORK_DAYS,
  type DosenStatus,
} from '../types';
import { type ParsedDosenRow } from '../xlsxHelper';
import { type RawCourseRecord, type RawDosenRecord } from '../courseRecords';
import type { JadwalState } from './useJadwalState';
import { shouldSyncWithBackend } from './backend';

export function useJadwalDosenController(state: JadwalState) {
  const { rawDosenRef, rawCoursesRef, updateRawDosen, updateRawCourses } =
    state;

  const resolvePendingCoursesWithDosen = useCallback(
    (nextDosenList: RawDosenRecord[], currentCourses: RawCourseRecord[]) => {
      return currentCourses.map((mk) => {
        if (mk.statusAntrean !== 'pending_dosen') return mk;
        let kode1 = mk.kodeDosen1;
        let kode2 = mk.kodeDosen2;
        if (!kode1 && mk.rawDosen1) {
          const matched1 = matchDosenByCodeOrName(mk.rawDosen1, nextDosenList);
          if (matched1) kode1 = matched1.kode;
        }
        if (!kode2 && mk.rawDosen2) {
          const matched2 = matchDosenByCodeOrName(mk.rawDosen2, nextDosenList);
          if (matched2) kode2 = matched2.kode;
        }
        const d1Ok = Boolean(kode1);
        const d2Ok = Boolean(kode2) || !mk.rawDosen2;
        if (d1Ok && d2Ok) {
          return {
            ...mk,
            kodeDosen1: kode1,
            kodeDosen2: kode2,
            rawDosen1: null,
            rawDosen2: null,
            statusAntrean: 'ready' as const,
          };
        }
        return {
          ...mk,
          kodeDosen1: kode1,
          kodeDosen2: kode2,
        };
      });
    },
    [],
  );

  const addDosen = useCallback(
    (input: { kode: string; nama: string; status: DosenStatus }) => {
      const kode = normalizeKodeDosen(input.kode);
      const nama = input.nama.trim();
      if (!kode || !nama) {
        return { ok: false, error: 'Kode Dosen dan Nama Dosen wajib diisi.' };
      }
      const currentDosen = rawDosenRef.current;
      if (currentDosen.some((d) => d.kode === kode)) {
        return {
          ok: false,
          error: `Kode dosen ${kode} sudah terdaftar. Gunakan kode unik yang lain.`,
        };
      }
      const duplicateName = currentDosen.some(
        (d) => d.nama.trim().toLowerCase() === nama.toLowerCase(),
      );
      const newRecord: RawDosenRecord = {
        kode,
        nama,
        status: input.status,
        ketersediaan: {
          kodeDosen: kode,
          hari: [...WORK_DAYS],
          startTime: '07:00',
          endTime: '18:00',
          isCustom: false,
        },
      };
      const nextDosen = updateRawDosen((prev) => [...prev, newRecord]);
      updateRawCourses((prev) =>
        resolvePendingCoursesWithDosen(nextDosen, prev),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest('/api/v1/dosen', {
          method: 'POST',
          body: JSON.stringify({ kode, nama, status: input.status }),
        }).catch(() => {});
      }

      return {
        ok: true,
        warning: duplicateName
          ? `Peringatan: Nama dosen "${nama}" sudah pernah terdaftar dengan kode lain.`
          : undefined,
      };
    },
    [
      rawDosenRef,
      resolvePendingCoursesWithDosen,
      updateRawCourses,
      updateRawDosen,
    ],
  );

  const updateDosen = useCallback(
    (
      oldKode: string,
      input: { kode: string; nama: string; status: DosenStatus },
    ) => {
      const normOld = normalizeKodeDosen(oldKode);
      const newKode = normalizeKodeDosen(input.kode);
      const nama = input.nama.trim();
      if (!newKode || !nama) {
        return { ok: false, error: 'Kode Dosen dan Nama Dosen wajib diisi.' };
      }
      const currentDosen = rawDosenRef.current;
      if (newKode !== normOld && currentDosen.some((d) => d.kode === newKode)) {
        return {
          ok: false,
          error: `Kode dosen ${newKode} sudah digunakan oleh dosen lain.`,
        };
      }
      const duplicateName = currentDosen.some(
        (d) =>
          d.kode !== normOld &&
          d.nama.trim().toLowerCase() === nama.toLowerCase(),
      );

      updateRawDosen((prev) =>
        prev.map((d) =>
          d.kode === normOld
            ? {
                ...d,
                kode: newKode,
                nama,
                status: input.status,
                ketersediaan: { ...d.ketersediaan, kodeDosen: newKode },
              }
            : d,
        ),
      );
      updateRawCourses((prev) =>
        prev.map((mk) => ({
          ...mk,
          kodeDosen1: mk.kodeDosen1 === normOld ? newKode : mk.kodeDosen1,
          kodeDosen2: mk.kodeDosen2 === normOld ? newKode : mk.kodeDosen2,
        })),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest(`/api/v1/dosen/${encodeURIComponent(normOld)}`, {
          method: 'PUT',
          body: JSON.stringify({ kode: newKode, nama, status: input.status }),
        }).catch(() => {});
      }

      return {
        ok: true,
        warning: duplicateName
          ? `Peringatan: Nama dosen "${nama}" juga dimiliki oleh kode dosen lain.`
          : undefined,
      };
    },
    [rawDosenRef, updateRawCourses, updateRawDosen],
  );

  const deleteDosen = useCallback(
    (kode: string, force = false) => {
      const target = normalizeKodeDosen(kode);
      const affected = rawCoursesRef.current.filter(
        (mk) => mk.kodeDosen1 === target || mk.kodeDosen2 === target,
      );
      if (affected.length > 0 && !force) {
        return {
          ok: false,
          requiresConfirm: true,
          affectedCount: affected.length,
        };
      }

      updateRawDosen((prev) => prev.filter((d) => d.kode !== target));
      if (affected.length > 0) {
        updateRawCourses((prev) =>
          prev.map((mk) => {
            if (mk.kodeDosen1 !== target && mk.kodeDosen2 !== target) {
              return mk;
            }
            const nextD1 = mk.kodeDosen1 === target ? null : mk.kodeDosen1;
            const nextD2 = mk.kodeDosen2 === target ? null : mk.kodeDosen2;
            return {
              ...mk,
              kodeDosen1: nextD1,
              kodeDosen2: nextD2,
              rawDosen1:
                nextD1 === null ? 'Dosen kosong (dihapus)' : mk.rawDosen1,
              statusAntrean:
                nextD1 === null ? 'pending_dosen' : mk.statusAntrean,
            };
          }),
        );
      }

      if (shouldSyncWithBackend()) {
        void apiRequest(
          `/api/v1/dosen/${encodeURIComponent(target)}?force=${force ? '1' : '0'}`,
          { method: 'DELETE' },
        ).catch(() => {});
      }

      return { ok: true, affectedCount: affected.length };
    },
    [rawCoursesRef, updateRawCourses, updateRawDosen],
  );

  const importDosenRows = useCallback(
    (rows: ParsedDosenRow[]) => {
      const existingCodes = new Set(rawDosenRef.current.map((d) => d.kode));
      const added: RawDosenRecord[] = [];
      const duplicates: string[] = [];

      for (const row of rows) {
        const kode = normalizeKodeDosen(row.kode);
        const nama = row.nama.trim();
        if (!kode || !nama) continue;
        if (existingCodes.has(kode)) {
          duplicates.push(`${kode} (${nama})`);
          continue;
        }
        existingCodes.add(kode);
        added.push({
          kode,
          nama,
          status: row.status,
          ketersediaan: {
            kodeDosen: kode,
            hari: [...WORK_DAYS],
            startTime: '07:00',
            endTime: '18:00',
            isCustom: false,
          },
        });
      }

      if (added.length > 0) {
        const nextDosen = updateRawDosen((prev) => [...prev, ...added]);
        updateRawCourses((prev) =>
          resolvePendingCoursesWithDosen(nextDosen, prev),
        );
      }

      if (shouldSyncWithBackend()) {
        void apiRequest('/api/v1/dosen/impor', {
          method: 'POST',
          body: JSON.stringify({ rows }),
        }).catch(() => {});
      }

      return {
        importedCount: added.length,
        duplicateCount: duplicates.length,
        duplicates,
      };
    },
    [
      rawDosenRef,
      resolvePendingCoursesWithDosen,
      updateRawCourses,
      updateRawDosen,
    ],
  );

  return { addDosen, updateDosen, deleteDosen, importDosenRows };
}
