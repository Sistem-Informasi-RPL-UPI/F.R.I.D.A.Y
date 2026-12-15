import {
  DAY_OPTIONS,
  buildTimelineBarPosition,
  deriveTimeRangeFromSlots,
  findBlockConflicts,
  formatIsoDateId,
  formatIsoDateTimeId,
  formatIsoDateToDayOfWeek,
  getSlotVisualMeta,
  getTodayIsoDate,
  minutesToTime,
  timeToMinutes,
  timesOverlap,
  type DeriveSlotsResult,
  type RoomScheduleBlock,
  type SlotVisualMeta,
  type SlotVisualType,
} from '../../../shared/campus-map';
import type { BadgeTone } from '../../../shared/ui';
import type { MergeCandidate, MyEffectiveScheduleItem } from '../api/pjApi';

export function getNextWorkingIsoDate(isoDate?: string): string {
  const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? isoDate
    : getTodayIsoDate();
  const parsed = new Date(`${base}T00:00:00`);
  if (!Number.isNaN(parsed.getTime()) && parsed.getDay() === 0) {
    parsed.setDate(parsed.getDate() + 1);
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return base;
}

export {
  DAY_OPTIONS,
  buildTimelineBarPosition,
  deriveTimeRangeFromSlots,
  findBlockConflicts,
  formatIsoDateId,
  formatIsoDateTimeId,
  formatIsoDateToDayOfWeek,
  getSlotVisualMeta,
  minutesToTime,
  timeToMinutes,
  timesOverlap,
  type DeriveSlotsResult,
  type SlotVisualMeta,
  type SlotVisualType,
};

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
  if (
    host.slot_type === 'pending' ||
    host.slot_type === 'organization' ||
    host.slot_type === 'organization_pending' ||
    host.schedule_entry_id === null ||
    host.schedule_requirement_id === null
  ) {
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

export function getScheduleChangeStatusMeta(
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired',
): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'pending':
      return { label: 'Menunggu ACC', tone: 'accent' };
    case 'approved':
      return { label: 'Disetujui', tone: 'success' };
    case 'rejected':
      return { label: 'Ditolak', tone: 'warning' };
    case 'cancelled':
      return { label: 'Dibatalkan', tone: 'outline' };
    case 'expired':
      return { label: 'Kedaluwarsa', tone: 'outline' };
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
