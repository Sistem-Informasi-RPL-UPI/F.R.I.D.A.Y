import {
  findEffectiveBlockConflicts,
  timeToMinutes,
} from '../../../shared/campus-map';
import {
  type AvailabilityTimeSlot,
  type RoomScheduleBlock,
} from '../api/pjApi';

export const MINUTES_PER_SKS = 50;

export function addMinutesToHhmm(hhmm: string, minsToAdd: number): string {
  const total = Math.min(23 * 60 + 59, timeToMinutes(hhmm) + minsToAdd);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getActiveBreakWindow(timeSlots: readonly AvailabilityTimeSlot[]): {
  start: string;
  end: string;
} {
  const breakSlot = timeSlots.find((s) => s.is_break);
  if (breakSlot) {
    return {
      start: breakSlot.start_time.slice(0, 5),
      end: breakSlot.end_time.slice(0, 5),
    };
  }
  return { start: '12:00', end: '13:00' };
}

export function computeManualEndTime(
  startHhmm: string,
  requiredMinutes: number,
  skipBreak: boolean,
  timeSlots: readonly AvailabilityTimeSlot[],
): string {
  if (!/^\d{2}:\d{2}$/.test(startHhmm)) {
    return addMinutesToHhmm('07:00', requiredMinutes);
  }
  const startMin = timeToMinutes(startHhmm);
  let endMin = startMin + requiredMinutes;
  if (skipBreak) {
    const bw = getActiveBreakWindow(timeSlots);
    const bStart = timeToMinutes(bw.start);
    const bEnd = timeToMinutes(bw.end);
    if (startMin < bEnd && endMin > Math.max(startMin, bStart)) {
      endMin += bEnd - Math.max(startMin, bStart);
    }
  }
  const clamped = Math.min(23 * 60 + 59, endMin);
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function pickConsecutiveFreeOrders(
  slots: readonly AvailabilityTimeSlot[],
  blocks: readonly RoomScheduleBlock[],
  startOrder: number,
  count: number,
  includeBreak = false,
): number[] {
  const startIdx = slots.findIndex((s) => s.slot_order === startOrder);
  if (startIdx < 0) return [];
  const collected: number[] = [];
  for (let i = startIdx; i < slots.length && collected.length < count; i++) {
    const slot = slots[i];
    if (slot.is_break && !includeBreak) continue;
    const occupied =
      findEffectiveBlockConflicts(
        slot.start_time,
        slot.end_time,
        blocks,
        slot.is_break,
      ).length > 0;
    if (occupied) break;
    collected.push(slot.slot_order);
  }
  return collected;
}

export function findFirstConsecutiveFreeWindow(
  slots: readonly AvailabilityTimeSlot[],
  blocks: readonly RoomScheduleBlock[],
  count: number,
): number[] {
  for (const slot of slots) {
    if (slot.is_break) continue;
    const windowOrders = pickConsecutiveFreeOrders(
      slots,
      blocks,
      slot.slot_order,
      count,
    );
    if (windowOrders.length === count) {
      return windowOrders;
    }
  }
  const firstFree = slots.find(
    (s) =>
      !s.is_break &&
      findEffectiveBlockConflicts(s.start_time, s.end_time, blocks, s.is_break)
        .length === 0,
  );
  return firstFree ? [firstFree.slot_order] : [];
}
