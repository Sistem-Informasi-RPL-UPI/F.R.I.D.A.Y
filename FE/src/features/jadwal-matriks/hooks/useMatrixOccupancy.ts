import { matrixSlotKey } from '../utils/matrixFormatting';
import { useMemo } from 'react';
import {
  buildKbkNightTimeSlots,
  getSegmentVisualSpan,
  isKbkRoom,
  useJadwalCourses,
  useJadwalRooms,
  useJadwalTime,
} from '../../../shared/jadwal';
import type { SlotOccupancy } from '../types';
import { useMatrixOverlay } from './useMatrixOverlay';

export function useMatrixOccupancy() {
  const { readyCourses } = useJadwalCourses();
  const { temporaryChanges, roomLoans } = useJadwalRooms();
  const { pengaturanWaktu } = useJadwalTime();
  const kbkNightSlots = useMemo(
    () => buildKbkNightTimeSlots(pengaturanWaktu),
    [pengaturanWaktu],
  );

  const kbkScheduledCount = useMemo(
    () =>
      readyCourses.filter((c) => c.segments.some((s) => isKbkRoom(s.room)))
        .length,
    [readyCourses],
  );

  // Build occupancy map: day|room|(pos|'BREAK') -> { course, segment, isStart }
  const slotOccupancy = useMemo(() => {
    const map: SlotOccupancy = new Map();
    for (const mk of readyCourses) {
      for (const seg of mk.segments) {
        const span = getSegmentVisualSpan(
          seg.day,
          seg.pos,
          seg.len,
          Boolean(seg.includeBreak),
          pengaturanWaktu,
        );
        span.occupiedSlots.forEach((slotRow, idx) => {
          const posKey = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
          map.set(matrixSlotKey(seg.day, seg.room, posKey), {
            course: mk,
            segment: seg,
            isStart: idx === 0,
          });
        });
      }
    }
    return map;
  }, [pengaturanWaktu, readyCourses]);

  const tempOccupancy = useMatrixOverlay(
    temporaryChanges,
    roomLoans,
    pengaturanWaktu,
  );

  return { slotOccupancy, tempOccupancy, kbkNightSlots, kbkScheduledCount };
}
export type MatrixOccupancy = ReturnType<typeof useMatrixOccupancy>;
