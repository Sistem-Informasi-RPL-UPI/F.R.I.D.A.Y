import { useCallback } from 'react';
import { timeToMinutes, type PengaturanWaktu } from '../types';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';

export function useJadwalTimeSettings(state: JadwalState, sync: JadwalSync) {
  const {
    pengaturanWaktuRef,
    rawDosenRef,
    rawCoursesRef,
    updatePengaturanWaktuState,
  } = state;
  const { syncSnapshotToBackend } = sync;

  const updatePengaturanWaktu = useCallback(
    (next: Partial<PengaturanWaktu>) => {
      const merged: PengaturanWaktu = {
        ...pengaturanWaktuRef.current,
        ...next,
      };
      if (merged.durasiSks < 15 || merged.durasiSks > 120) {
        return {
          ok: false,
          error: 'Durasi per SKS harus berada di antara 15 sampai 120 menit.',
        };
      }
      if (merged.istirahatMulai && merged.istirahatSelesai) {
        const startMin = timeToMinutes(merged.mulaiPagi);
        const bStart = timeToMinutes(merged.istirahatMulai);
        const bEnd = timeToMinutes(merged.istirahatSelesai);
        if (bStart < startMin + merged.durasiSks) {
          return {
            ok: false,
            error:
              'Jam mulai istirahat harus memberi ruang minimal 1 SKS setelah jam mulai pagi.',
          };
        }
        if (bEnd <= bStart) {
          return {
            ok: false,
            error:
              'Jam selesai istirahat harus lebih akhir dari jam mulai istirahat.',
          };
        }
        const breakMins = bEnd - bStart;
        if (breakMins < 15 || breakMins > 240) {
          return {
            ok: false,
            error:
              'Durasi istirahat harus berada di antara 15 sampai 240 menit.',
          };
        }
        merged.istirahat = breakMins;
      } else if (merged.istirahat < 15 || merged.istirahat > 240) {
        return {
          ok: false,
          error: 'Durasi istirahat harus berada di antara 15 sampai 240 menit.',
        };
      }

      if (merged.istirahatMulaiJumat && merged.mulaiSiangJumat) {
        const fStart = timeToMinutes(merged.mulaiPagiJumat);
        const fbStart = timeToMinutes(merged.istirahatMulaiJumat);
        const fbEnd = timeToMinutes(merged.mulaiSiangJumat);
        if (fbStart < fStart + merged.durasiSks) {
          return {
            ok: false,
            error:
              'Jam mulai istirahat Jumat harus memberi ruang minimal 1 SKS setelah jam mulai pagi Jumat.',
          };
        }
        if (fbEnd <= fbStart || fbEnd - fbStart < 15 || fbEnd - fbStart > 240) {
          return {
            ok: false,
            error:
              'Rentang jam istirahat Jumat harus valid dengan durasi 15 sampai 240 menit.',
          };
        }
      }

      updatePengaturanWaktuState(merged);

      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: rawCoursesRef.current,
        pengaturanWaktu: merged,
      });

      return { ok: true };
    },
    [
      pengaturanWaktuRef,
      rawCoursesRef,
      rawDosenRef,
      syncSnapshotToBackend,
      updatePengaturanWaktuState,
    ],
  );

  return { updatePengaturanWaktu };
}
