import { useCallback } from 'react';
import { apiRequest } from '../../api/client';
import {
  ALL_DAYS,
  normalizeKodeDosen,
  timeToMinutes,
  WORK_DAYS,
  type DailyTimeWindow,
  type DayName,
} from '../types';
import type { JadwalState } from './useJadwalState';
import { shouldSyncWithBackend } from './backend';

export function useJadwalAvailability(state: JadwalState) {
  const { updateRawDosen } = state;

  const updateKetersediaanDosen = useCallback(
    (
      kodeDosen: string,
      input: {
        hari?: DayName[];
        startTime?: string;
        endTime?: string;
        jamPerHari?: Partial<Record<DayName, DailyTimeWindow>>;
        reset?: boolean;
      },
    ) => {
      const target = normalizeKodeDosen(kodeDosen);
      if (input.reset) {
        updateRawDosen((prev) =>
          prev.map((d) =>
            d.kode === target
              ? {
                  ...d,
                  ketersediaan: {
                    kodeDosen: target,
                    hari: [...WORK_DAYS],
                    startTime: '07:00',
                    endTime: '18:00',
                    isCustom: false,
                  },
                }
              : d,
          ),
        );
        if (shouldSyncWithBackend()) {
          void apiRequest(
            `/api/v1/dosen/${encodeURIComponent(target)}/ketersediaan`,
            {
              method: 'PUT',
              body: JSON.stringify({ reset: true }),
            },
          ).catch(() => {});
        }
        return { ok: true };
      }

      const rawHari = input.hari ?? [...WORK_DAYS];
      const hari = ALL_DAYS.filter((d) => rawHari.includes(d));
      if (hari.length === 0) {
        return {
          ok: false,
          error: 'Pilih minimal satu hari mengajar yang diizinkan.',
        };
      }

      const fallbackStart = input.startTime ?? '07:00';
      const fallbackEnd = input.endTime ?? '18:00';
      const jamPerHari: Partial<Record<DayName, DailyTimeWindow>> = {};
      let minStartMin = 24 * 60;
      let maxEndMin = 0;
      let summaryStart = fallbackStart;
      let summaryEnd = fallbackEnd;

      for (const day of hari) {
        const custom = input.jamPerHari?.[day];
        const dayStart = custom?.startTime || fallbackStart;
        const dayEnd = custom?.endTime || fallbackEnd;
        const sMin = timeToMinutes(dayStart);
        const eMin = timeToMinutes(dayEnd);
        if (sMin >= eMin) {
          return {
            ok: false,
            error: `Jam mulai mengajar hari ${day} harus lebih awal daripada jam selesai.`,
          };
        }
        jamPerHari[day] = { startTime: dayStart, endTime: dayEnd };
        if (sMin < minStartMin) {
          minStartMin = sMin;
          summaryStart = dayStart;
        }
        if (eMin > maxEndMin) {
          maxEndMin = eMin;
          summaryEnd = dayEnd;
        }
      }

      const isDefault =
        hari.length === WORK_DAYS.length &&
        WORK_DAYS.every((wd) => hari.includes(wd)) &&
        hari.every((wd) => {
          const dw = jamPerHari[wd];
          return dw?.startTime === '07:00' && dw?.endTime === '18:00';
        });

      updateRawDosen((prev) =>
        prev.map((d) =>
          d.kode === target
            ? {
                ...d,
                ketersediaan: {
                  kodeDosen: target,
                  hari,
                  startTime: summaryStart,
                  endTime: summaryEnd,
                  jamPerHari,
                  isCustom: !isDefault,
                },
              }
            : d,
        ),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest(
          `/api/v1/dosen/${encodeURIComponent(target)}/ketersediaan`,
          {
            method: 'PUT',
            body: JSON.stringify({
              hari,
              startTime: summaryStart,
              endTime: summaryEnd,
              jamPerHari,
            }),
          },
        ).catch(() => {});
      }

      return { ok: true };
    },
    [updateRawDosen],
  );

  return { updateKetersediaanDosen };
}
