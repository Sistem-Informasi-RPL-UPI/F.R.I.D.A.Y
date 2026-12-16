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

export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export function computeTargetStartExpiryIso(
  changeType: 'temporary' | 'permanent',
  targetDate: string | null | undefined,
  targetDayOfWeek: number | null | undefined,
  targetStartTime: string | null | undefined,
  nowMs: number,
): string | null {
  const rawStart = (targetStartTime?.trim() || '07:00').slice(0, 5);
  const hhmm = /^\d{2}:\d{2}$/.test(rawStart) ? rawStart : '07:00';

  if (
    changeType === 'temporary' &&
    targetDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(targetDate)
  ) {
    const dt = new Date(`${targetDate}T${hhmm}:00`);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  }

  const targetDay =
    targetDayOfWeek && targetDayOfWeek >= 1 && targetDayOfWeek <= 6
      ? targetDayOfWeek
      : 1;
  const [hh, mm] = hhmm.split(':').map(Number);
  const candidate = new Date(nowMs);
  candidate.setHours(hh, mm, 0, 0);
  const currentIsoDay = candidate.getDay() === 0 ? 7 : candidate.getDay();
  const daysAhead = (targetDay - currentIsoDay + 7) % 7;
  candidate.setDate(candidate.getDate() + daysAhead);
  if (candidate.getTime() <= nowMs) {
    candidate.setDate(candidate.getDate() + 7);
  }
  return candidate.toISOString();
}

export function getEffectiveScheduleChangeStatus<T extends string>(
  item: { status: T; expires_at?: string | null },
  nowMs: number,
): T | 'expired' {
  if (item.status === 'pending' && item.expires_at) {
    const expiresTs = new Date(item.expires_at).getTime();
    if (!Number.isNaN(expiresTs) && nowMs >= expiresTs) {
      return 'expired';
    }
  }
  return item.status;
}

export function needsOfflineAcademicConfirmation(
  item: {
    status: string;
    created_at: string | null;
    expires_at?: string | null;
  },
  nowMs: number,
): boolean {
  if (getEffectiveScheduleChangeStatus(item, nowMs) !== 'pending') {
    return false;
  }

  if (item.created_at) {
    const createdTs = new Date(item.created_at).getTime();
    if (!Number.isNaN(createdTs) && nowMs - createdTs >= THREE_DAYS_MS) {
      return true;
    }
  }

  if (item.expires_at) {
    const expiresTs = new Date(item.expires_at).getTime();
    if (!Number.isNaN(expiresTs) && expiresTs - nowMs <= THREE_DAYS_MS) {
      return true;
    }
  }

  return false;
}

export function getIsoWeekKey(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return '';
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(utcDate.getTime())) {
    return '';
  }
  const isoDay = utcDate.getUTCDay() === 0 ? 7 : utcDate.getUTCDay();
  utcDate.setUTCDate(utcDate.getUTCDate() - (isoDay - 1));
  const my = utcDate.getUTCFullYear();
  const mm = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const md = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${my}-${mm}-${md}`;
}

export function isUpcomingTemporaryChange(
  item: {
    target_date: string | null;
    target_end_time?: string | null;
  },
  nowMs: number,
): boolean {
  if (!item.target_date || !/^\d{4}-\d{2}-\d{2}$/.test(item.target_date)) {
    return false;
  }
  const rawEnd = item.target_end_time?.trim() || '23:59';
  const hhmm = rawEnd.slice(0, 5);
  const timePart = /^\d{2}:\d{2}$/.test(hhmm) ? `${hhmm}:00` : '23:59:59';
  const endTs = new Date(`${item.target_date}T${timePart}`).getTime();
  if (Number.isNaN(endTs)) {
    return false;
  }
  return endTs > nowMs;
}

export function getNextWorkingIsoDate(isoDate?: string): string {
  const base =
    isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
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
