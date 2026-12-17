import { matrixSlotKey } from '../utils/matrixFormatting';
import { useMemo } from 'react';

import {
  getSegmentVisualSpan,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';

export type MatrixOverlayItem =
  | { kind: 'temp'; data: TemporaryScheduleOverlay }
  | { kind: 'loan'; data: RoomLoanOverlay };

export function useMatrixOverlay(
  temporaryChanges: readonly TemporaryScheduleOverlay[],
  roomLoans: readonly RoomLoanOverlay[],
  pengaturanWaktu: PengaturanWaktu,
) {
  return useMemo(() => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const map = new Map<
      string,
      {
        startItems: MatrixOverlayItem[];
        maxSpanLen: number;
        coveredByStart: boolean;
      }
    >();
    const allOverlays: MatrixOverlayItem[] = [
      ...temporaryChanges
        .filter((tc) => !tc.targetDate || tc.targetDate >= todayIso)
        .map((tc): MatrixOverlayItem => ({
          kind: 'temp',
          data: tc,
        })),
      ...roomLoans
        .filter((loan) => !loan.bookingDate || loan.bookingDate >= todayIso)
        .map((loan): MatrixOverlayItem => ({
          kind: 'loan',
          data: loan,
        })),
    ];
    for (const item of allOverlays) {
      const { day, room, pos, len, includeBreak } = item.data;
      const span = getSegmentVisualSpan(
        day,
        pos,
        len,
        Boolean(includeBreak),
        pengaturanWaktu,
      );
      span.occupiedSlots.forEach((slotRow, idx) => {
        const posKey = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
        const key = matrixSlotKey(day, room, posKey);
        const existing = map.get(key) ?? {
          startItems: [],
          maxSpanLen: 1,
          coveredByStart: false,
        };
        if (idx === 0) {
          existing.startItems.push(item);
          existing.maxSpanLen = Math.max(
            existing.maxSpanLen,
            span.occupiedSlots.length,
          );
        } else {
          existing.coveredByStart = true;
        }
        map.set(key, existing);
      });
    }
    return map;
  }, [pengaturanWaktu, roomLoans, temporaryChanges]);
}
