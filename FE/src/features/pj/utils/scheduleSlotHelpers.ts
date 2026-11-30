import type { BadgeTone } from '../../../shared/ui';
import type {
  AvailabilityTimeSlot,
  MergeCandidate,
  MyEffectiveScheduleItem,
  RoomScheduleBlock,
} from '../api/pjApi';

export type SlotVisualType =
  'permanent' | 'temporary' | 'pending' | 'merged' | 'empty';

export interface SlotVisualMeta {
  label: string;
  badgeTone: BadgeTone;
  cssModifier: string;
  description: string;
  selectable: boolean;
}

export const DAY_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: 'Senin' },
  { value: 2, label: 'Selasa' },
  { value: 3, label: 'Rabu' },
  { value: 4, label: 'Kamis' },
  { value: 5, label: 'Jumat' },
  { value: 6, label: 'Sabtu' },
];

export function getSlotVisualMeta(slotType: SlotVisualType): SlotVisualMeta {
  switch (slotType) {
    case 'permanent':
      return {
        label: 'Permanen',
        badgeTone: 'primary',
        cssModifier: 'pj-slot--permanent',
        description: 'Jadwal kuliah resmi yang berlaku tetap.',
        selectable: false,
      };
    case 'temporary':
      return {
        label: 'Sementara',
        badgeTone: 'secondary',
        cssModifier: 'pj-slot--temporary',
        description: 'Pindahan sementara pada tanggal ini.',
        selectable: false,
      };
    case 'pending':
      return {
        label: 'Menunggu',
        badgeTone: 'accent',
        cssModifier: 'pj-slot--pending',
        description: 'Slot sedang ditahan oleh pengajuan yang menunggu ACC.',
        selectable: false,
      };
    case 'merged':
      return {
        label: 'Gabungan',
        badgeTone: 'primary',
        cssModifier: 'pj-slot--merged',
        description: 'Slot ditempati bersama oleh dua kelas.',
        selectable: false,
      };
    case 'empty':
      return {
        label: 'Kosong',
        badgeTone: 'success',
        cssModifier: 'pj-slot--empty',
        description: 'Slot tersedia dan dapat dipilih untuk pengajuan pindah.',
        selectable: true,
      };
  }
}

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.trim().split(':');
  const hours = Number(parts[0] ?? 0);
  const minutes = Number(parts[1] ?? 0);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && a2 > b1;
}

export type DeriveSlotsResult =
  | { valid: true; startTime: string; endTime: string }
  | { valid: false; error: string };

export function deriveTimeRangeFromSlots(
  selectedSlotIds: readonly number[],
  allSlots: readonly AvailabilityTimeSlot[],
): DeriveSlotsResult {
  if (selectedSlotIds.length === 0) {
    return { valid: false, error: 'Pilih minimal 1 blok waktu.' };
  }

  const slotMap = new Map<number, AvailabilityTimeSlot>();
  for (const slot of allSlots) {
    slotMap.set(slot.id, slot);
  }

  const chosen: AvailabilityTimeSlot[] = [];
  for (const id of selectedSlotIds) {
    const found = slotMap.get(id);
    if (!found) {
      return { valid: false, error: 'Blok waktu tidak ditemukan.' };
    }
    if (found.is_break) {
      return { valid: false, error: 'Blok jam istirahat tidak dapat dipilih.' };
    }
    chosen.push(found);
  }

  chosen.sort((a, b) => a.slot_order - b.slot_order);

  for (let i = 1; i < chosen.length; i++) {
    if (chosen[i].slot_order !== chosen[i - 1].slot_order + 1) {
      return {
        valid: false,
        error: 'Blok waktu yang dipilih harus berurutan tanpa celah.',
      };
    }
  }

  return {
    valid: true,
    startTime: chosen[0].start_time.slice(0, 5),
    endTime: chosen[chosen.length - 1].end_time.slice(0, 5),
  };
}

export function findBlockConflicts(
  startTime: string,
  endTime: string,
  blocks: readonly RoomScheduleBlock[],
): RoomScheduleBlock[] {
  return blocks.filter((block) =>
    timesOverlap(startTime, endTime, block.start_time, block.end_time),
  );
}

export function buildTimelineBarPosition(
  startTime: string,
  endTime: string,
  dayStart = '07:00',
  dayEnd = '18:00',
): { topPercent: number; heightPercent: number } {
  const minStart = timeToMinutes(dayStart);
  const maxEnd = timeToMinutes(dayEnd);
  const span = Math.max(60, maxEnd - minStart);

  const clampedStart = Math.max(
    minStart,
    Math.min(maxEnd, timeToMinutes(startTime)),
  );
  const clampedEnd = Math.max(
    clampedStart + 15,
    Math.min(maxEnd, timeToMinutes(endTime)),
  );

  const topPercent = ((clampedStart - minStart) / span) * 100;
  const heightPercent = ((clampedEnd - clampedStart) / span) * 100;

  return {
    topPercent: Number(topPercent.toFixed(2)),
    heightPercent: Number(heightPercent.toFixed(2)),
  };
}

export function detectClientMergeCandidate(
  scheduleItem: MyEffectiveScheduleItem | null,
  roomCapacity: number,
  startTime: string,
  endTime: string,
  blocks: readonly RoomScheduleBlock[],
): { block: RoomScheduleBlock; candidate: MergeCandidate } | null {
  if (
    !scheduleItem ||
    !scheduleItem.course ||
    !scheduleItem.lecturer ||
    !scheduleItem.student_class
  ) {
    return null;
  }

  const conflicts = findBlockConflicts(startTime, endTime, blocks);
  if (conflicts.length !== 1) {
    return null;
  }

  const host = conflicts[0];
  if (host.slot_type === 'pending') {
    return null;
  }

  if (host.start_time !== startTime || host.end_time !== endTime) {
    return null;
  }

  if (
    host.course?.id !== scheduleItem.course.id ||
    host.lecturer?.id !== scheduleItem.lecturer.id
  ) {
    return null;
  }

  if (host.schedule_requirement_id === scheduleItem.schedule_requirement_id) {
    return null;
  }

  const guestClassId = scheduleItem.student_class.id;
  if (
    host.merged_classes.some((item) => item.student_class?.id === guestClassId)
  ) {
    return null;
  }

  const combinedCount =
    host.total_student_count + scheduleItem.student_class.student_count;
  if (roomCapacity < combinedCount) {
    return null;
  }

  return {
    block: host,
    candidate: {
      host_schedule_entry_id: host.schedule_entry_id,
      host_schedule_change_id: host.schedule_change_id,
      host_class_name: host.student_class?.name ?? null,
      course_code: host.course?.code ?? null,
      course_name: host.course?.name ?? null,
      lecturer_name: host.lecturer?.name ?? null,
      lecturer_nip: host.lecturer?.nip ?? null,
      combined_student_count: combinedCount,
      room_capacity: roomCapacity,
      has_host_pj: true,
      host_pj_name: null,
    },
  };
}

export function formatIsoDateToDayOfWeek(isoDate: string): number {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return 1;
  }
  const day = d.getDay();
  return day === 0 ? 7 : day;
}

export function formatIsoDateId(isoDate: string | null | undefined): string {
  if (!isoDate) return '-';
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatIsoDateTimeId(
  isoDateTime: string | null | undefined,
): string {
  if (!isoDateTime) return '-';
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return isoDateTime;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function getScheduleChangeStatusMeta(
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired',
): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'pending':
      return { label: 'Menunggu ACC', tone: 'accent' };
    case 'approved':
      return { label: 'Disetujui', tone: 'success' };
    case 'rejected':
      return { label: 'Ditolak', tone: 'danger' };
    case 'cancelled':
      return { label: 'Dibatalkan', tone: 'secondary' };
    case 'expired':
      return { label: 'Kedaluwarsa', tone: 'danger' };
  }
}

export function getHostPjStatusMeta(
  hostPjStatus: 'not_required' | 'pending' | 'approved' | 'rejected',
): { label: string; tone: BadgeTone } {
  switch (hostPjStatus) {
    case 'pending':
      return { label: 'Menunggu PJ Penghuni', tone: 'accent' };
    case 'approved':
      return { label: 'Disetujui PJ Penghuni', tone: 'success' };
    case 'rejected':
      return { label: 'Ditolak PJ Penghuni', tone: 'danger' };
    case 'not_required':
      return { label: 'Tanpa Persetujuan PJ Penghuni', tone: 'secondary' };
  }
}
