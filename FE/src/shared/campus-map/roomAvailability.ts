import { apiRequest } from '../api/client';
import type { DayName, MataKuliah } from '../jadwal';
import type { BadgeTone } from '../ui';
import { getDayNameFromDate, type BookableRoom } from './campusBuildings';

export interface AcademicPeriodSummary {
  id: number;
  code: string;
  name: string;
  start_date?: string | null;
  end_date?: string | null;
}

export interface StudyProgramSummary {
  id: number;
  code: string;
  name: string;
  color_hex?: string;
}

export interface CourseSummary {
  id: number;
  code: string;
  name: string;
  sks: number;
  study_program: StudyProgramSummary | null;
}

export interface LecturerSummary {
  id: number;
  nip: string;
  name: string;
}

export interface StudentClassSummary {
  id: number;
  name: string;
  student_count: number;
}

export interface RoomSummary {
  id: number;
  building_id?: number;
  building_code?: string | null;
  building_name?: string | null;
  code: string;
  short_code: string | null;
  name: string;
  floor: number;
  capacity?: number;
  room_type?: string;
}

export interface AvailabilityTimeSlot {
  id: number;
  day_of_week: number;
  slot_order: number;
  start_time: string;
  end_time: string;
  label: string;
  is_break: boolean;
}

export interface MergedClassItem {
  schedule_entry_id: number | null;
  schedule_change_id: number | null;
  course: CourseSummary | null;
  lecturer: LecturerSummary | null;
  student_class: StudentClassSummary | null;
}

export interface OrganizationBookingSummary {
  room_loan_id: number;
  event_name: string;
  organization_name: string;
  pic_name: string | null;
  attendee_count: number;
  status: string;
  status_label: string;
}

export type BlockSlotType =
  | 'permanent'
  | 'temporary'
  | 'pending'
  | 'merged'
  | 'organization'
  | 'organization_pending';

export interface RoomScheduleBlock {
  slot_type: BlockSlotType;
  status: string;
  change_type: 'temporary' | 'permanent' | null;
  schedule_entry_id: number | null;
  schedule_change_id: number | null;
  schedule_requirement_id: number | null;
  room_loan_id?: number | null;
  start_time: string;
  end_time: string;
  start_time_full: string;
  end_time_full: string;
  skip_break?: boolean;
  target_date: string | null;
  origin_label: string | null;
  requester_name?: string | null;
  is_merge: boolean;
  course: CourseSummary | null;
  lecturer: LecturerSummary | null;
  student_class: StudentClassSummary | null;
  merged_classes: MergedClassItem[];
  total_student_count: number;
  organization_booking?: OrganizationBookingSummary | null;
}

export interface RoomAvailabilityResponse {
  room: RoomSummary | null;
  mode: 'date' | 'day_of_week';
  date: string | null;
  day_of_week: number;
  day_name: string;
  academic_period: AcademicPeriodSummary | null;
  schedule_run_id: number | null;
  time_slots: AvailabilityTimeSlot[];
  blocks: RoomScheduleBlock[];
}

export type SlotVisualType = BlockSlotType | 'empty';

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

export const STANDARD_DEMO_TIME_SLOTS: AvailabilityTimeSlot[] = [
  {
    id: 1,
    day_of_week: 1,
    slot_order: 1,
    start_time: '07:00',
    end_time: '07:50',
    label: '07:00 - 07:50',
    is_break: false,
  },
  {
    id: 2,
    day_of_week: 1,
    slot_order: 2,
    start_time: '07:50',
    end_time: '08:40',
    label: '07:50 - 08:40',
    is_break: false,
  },
  {
    id: 3,
    day_of_week: 1,
    slot_order: 3,
    start_time: '08:40',
    end_time: '09:30',
    label: '08:40 - 09:30',
    is_break: false,
  },
  {
    id: 4,
    day_of_week: 1,
    slot_order: 4,
    start_time: '09:30',
    end_time: '10:20',
    label: '09:30 - 10:20',
    is_break: false,
  },
  {
    id: 5,
    day_of_week: 1,
    slot_order: 5,
    start_time: '10:20',
    end_time: '11:10',
    label: '10:20 - 11:10',
    is_break: false,
  },
  {
    id: 6,
    day_of_week: 1,
    slot_order: 6,
    start_time: '11:10',
    end_time: '12:00',
    label: '11:10 - 12:00',
    is_break: false,
  },
  {
    id: 7,
    day_of_week: 1,
    slot_order: 7,
    start_time: '12:00',
    end_time: '13:00',
    label: 'Istirahat 12:00 - 13:00',
    is_break: true,
  },
  {
    id: 8,
    day_of_week: 1,
    slot_order: 8,
    start_time: '13:00',
    end_time: '13:50',
    label: '13:00 - 13:50',
    is_break: false,
  },
  {
    id: 9,
    day_of_week: 1,
    slot_order: 9,
    start_time: '13:50',
    end_time: '14:40',
    label: '13:50 - 14:40',
    is_break: false,
  },
  {
    id: 10,
    day_of_week: 1,
    slot_order: 10,
    start_time: '14:40',
    end_time: '15:30',
    label: '14:40 - 15:30',
    is_break: false,
  },
  {
    id: 11,
    day_of_week: 1,
    slot_order: 11,
    start_time: '15:30',
    end_time: '16:20',
    label: '15:30 - 16:20',
    is_break: false,
  },
  {
    id: 12,
    day_of_week: 1,
    slot_order: 12,
    start_time: '16:20',
    end_time: '17:10',
    label: '16:20 - 17:10',
    is_break: false,
  },
  {
    id: 13,
    day_of_week: 1,
    slot_order: 13,
    start_time: '17:10',
    end_time: '18:00',
    label: '17:10 - 18:00',
    is_break: false,
  },
];

export const DEFAULT_BREAK_WINDOW = {
  start: '12:00',
  end: '13:00',
} as const;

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
    case 'organization':
      return {
        label: 'Acara Ormawa',
        badgeTone: 'secondary',
        cssModifier: 'pj-slot--organization',
        description: 'Ruangan telah disetujui untuk kegiatan organisasi.',
        selectable: false,
      };
    case 'organization_pending':
      return {
        label: 'Proses Ormawa',
        badgeTone: 'accent',
        cssModifier: 'pj-slot--organization-pending',
        description:
          'Slot sedang ditahan oleh pengajuan organisasi yang sedang diproses.',
        selectable: false,
      };
    case 'empty':
      return {
        label: 'Kosong',
        badgeTone: 'success',
        cssModifier: 'pj-slot--empty',
        description: 'Slot tersedia dan dapat dipilih untuk pengajuan.',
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
  options?: { allowBreak?: boolean; allowBreakGap?: boolean },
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
    if (found.is_break && !options?.allowBreak) {
      return { valid: false, error: 'Blok jam istirahat tidak dapat dipilih.' };
    }
    chosen.push(found);
  }

  chosen.sort((a, b) => a.slot_order - b.slot_order);

  for (let i = 1; i < chosen.length; i++) {
    const prevOrder = chosen[i - 1].slot_order;
    const currOrder = chosen[i].slot_order;
    if (currOrder !== prevOrder + 1) {
      if (options?.allowBreakGap) {
        const between = allSlots.filter(
          (s) => s.slot_order > prevOrder && s.slot_order < currOrder,
        );
        const allBetweenBreak =
          between.length === currOrder - prevOrder - 1 &&
          between.length > 0 &&
          between.every((s) => s.is_break);
        if (allBetweenBreak) {
          continue;
        }
      }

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

export function getBreakTimeOverlap(
  startTime: string,
  endTime: string,
  timeSlots: readonly AvailabilityTimeSlot[],
): {
  overlaps: boolean;
  breakLabel: string;
  overlapMinutes: number;
  breakStart: string;
  breakEnd: string;
} {
  if (
    !startTime ||
    !endTime ||
    !/^\d{2}:\d{2}/.test(startTime) ||
    !/^\d{2}:\d{2}/.test(endTime) ||
    timeToMinutes(endTime) <= timeToMinutes(startTime)
  ) {
    return {
      overlaps: false,
      breakLabel: '',
      overlapMinutes: 0,
      breakStart: '',
      breakEnd: '',
    };
  }

  const breakSlots = timeSlots.filter((s) => s.is_break);
  const windows =
    breakSlots.length > 0
      ? breakSlots.map((s) => ({
          start: s.start_time.slice(0, 5),
          end: s.end_time.slice(0, 5),
        }))
      : [DEFAULT_BREAK_WINDOW];

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  let overlapMinutes = 0;
  let matchedLabel = '';
  let matchedStart = '';
  let matchedEnd = '';

  for (const w of windows) {
    const bStart = timeToMinutes(w.start);
    const bEnd = timeToMinutes(w.end);
    const overlap = Math.max(
      0,
      Math.min(endMin, bEnd) - Math.max(startMin, bStart),
    );
    if (overlap > 0) {
      overlapMinutes += overlap;
      if (!matchedLabel) {
        matchedLabel = `${w.start}–${w.end}`;
        matchedStart = w.start;
        matchedEnd = w.end;
      }
    }
  }

  return {
    overlaps: overlapMinutes > 0,
    breakLabel: matchedLabel,
    overlapMinutes,
    breakStart: matchedStart,
    breakEnd: matchedEnd,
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

export function findEffectiveBlockConflicts(
  startTime: string,
  endTime: string,
  blocks: readonly RoomScheduleBlock[],
  isBreakSlot = false,
): RoomScheduleBlock[] {
  const conflicts = findBlockConflicts(startTime, endTime, blocks);
  if (!isBreakSlot) return conflicts;
  return conflicts.filter((block) => !block.skip_break);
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

export async function fetchSharedRoomAvailability(
  roomId: number,
  params: { date?: string; dayOfWeek?: number },
): Promise<RoomAvailabilityResponse> {
  const query = new URLSearchParams();
  if (params.date) {
    query.set('date', params.date);
  } else if (params.dayOfWeek) {
    query.set('day_of_week', String(params.dayOfWeek));
  }

  const res = await apiRequest<{ data: RoomAvailabilityResponse }>(
    `/api/v1/rooms/${roomId}/availability?${query.toString()}`,
  );
  return res.data;
}

export async function fetchBackendScheduledCourses(): Promise<MataKuliah[]> {
  const res = await apiRequest<{
    data?: { scheduled_courses?: MataKuliah[] };
  }>('/api/v1/jadwal');
  return res.data?.scheduled_courses ?? [];
}

const DAY_NUMBER_TO_NAME: Record<number, DayName | undefined> = {
  1: 'SENIN',
  2: 'SELASA',
  3: 'RABU',
  4: 'KAMIS',
  5: 'JUMAT',
};

export function computeOccupiedRoomIdsForDate(
  courses: readonly MataKuliah[],
  isoDate: string,
): Set<number> {
  const dayName = getDayNameFromDate(isoDate);
  const occupied = new Set<number>();
  if (!dayName) return occupied;

  for (const course of courses) {
    for (const seg of course.segments) {
      if (seg.day === dayName) {
        occupied.add(seg.room);
      }
    }
  }
  return occupied;
}

export function computeRoomSessionCountsForDate(
  courses: readonly MataKuliah[],
  rooms: readonly BookableRoom[],
  isoDate: string,
): Map<string, number> {
  const dayName = getDayNameFromDate(isoDate);
  const counts = new Map<string, number>();
  if (!dayName) return counts;

  const byJadwalRoomId = new Map<number, string>();
  for (const room of rooms) {
    if (room.jadwalRoomId !== undefined) {
      byJadwalRoomId.set(room.jadwalRoomId, room.id);
    }
  }

  for (const course of courses) {
    for (const seg of course.segments) {
      if (seg.day !== dayName) continue;
      const roomId = byJadwalRoomId.get(seg.room);
      if (roomId) {
        counts.set(roomId, (counts.get(roomId) ?? 0) + 1);
      }
    }
  }
  return counts;
}

export function buildAcademicBlocksForRoom(
  courses: readonly MataKuliah[],
  room: BookableRoom,
  dayOfWeek: number,
): RoomScheduleBlock[] {
  const dayName = DAY_NUMBER_TO_NAME[dayOfWeek];
  if (!dayName || room.jadwalRoomId === undefined) return [];

  const blocks: RoomScheduleBlock[] = [];
  for (const course of courses) {
    for (const seg of course.segments) {
      if (seg.day !== dayName || seg.room !== room.jadwalRoomId) continue;
      const lecturerName =
        course.dosen1?.nama ?? course.dosen2?.nama ?? 'Dosen Pengampu';
      const lecturerCode = course.kodeDosen1 ?? course.kodeDosen2 ?? '-';
      blocks.push({
        slot_type: 'permanent',
        status: 'approved',
        change_type: null,
        schedule_entry_id: course.id,
        schedule_change_id: null,
        schedule_requirement_id: course.id,
        start_time: seg.startTime,
        end_time: seg.endTime,
        start_time_full: `${seg.startTime}:00`,
        end_time_full: `${seg.endTime}:00`,
        target_date: null,
        origin_label: null,
        is_merge: false,
        course: {
          id: course.id,
          code: course.kode,
          name: course.nama,
          sks: course.sks,
          study_program: {
            id: 1,
            code: course.prodi,
            name: course.prodi,
          },
        },
        lecturer: {
          id: course.id,
          nip: lecturerCode,
          name: lecturerName,
        },
        student_class: {
          id: course.id,
          name: course.kelas,
          student_count: 35,
        },
        merged_classes: [],
        total_student_count: 35,
      });
    }
  }

  return blocks.sort(
    (a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time),
  );
}
