import {
  apiRequest,
  ensureCsrfCookie,
  shouldUseBackendApi,
} from '../../../shared/api/client';
import {
  getTodayIsoDate,
  type AcademicPeriodSummary,
  type AvailabilityTimeSlot,
  type BlockSlotType,
  type CourseSummary,
  type LecturerSummary,
  type MergedClassItem,
  type OrganizationBookingSummary,
  type RoomAvailabilityResponse,
  type RoomScheduleBlock,
  type RoomSummary,
  type StudentClassSummary,
  type StudyProgramSummary,
} from '../../../shared/campus-map';
import type { AuthUser } from '../../auth';
import {
  computeTargetStartExpiryIso,
  getIsoWeekKey,
  isUpcomingTemporaryChange,
} from '../utils/scheduleSlotHelpers';

export type {
  AcademicPeriodSummary,
  AvailabilityTimeSlot,
  BlockSlotType,
  CourseSummary,
  LecturerSummary,
  MergedClassItem,
  OrganizationBookingSummary,
  RoomAvailabilityResponse,
  RoomScheduleBlock,
  RoomSummary,
  StudentClassSummary,
  StudyProgramSummary,
};

export interface ClaimableRequirement {
  id: number;
  academic_period: AcademicPeriodSummary | null;
  course: CourseSummary | null;
  lecturer: LecturerSummary | null;
  student_class: StudentClassSummary | null;
  has_approved_pj: boolean;
  approved_pj_name: string | null;
}

export interface PjAssignmentItem {
  id: number;
  status: 'pending' | 'approved' | 'rejected';
  notes: string | null;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string | null;
  user: {
    id: number;
    name: string;
    email: string;
    nim_nip: string | null;
    study_program: StudyProgramSummary | null;
  } | null;
  schedule_requirement: {
    id: number;
    academic_period: AcademicPeriodSummary | null;
    course: CourseSummary | null;
    lecturer: LecturerSummary | null;
    student_class: StudentClassSummary | null;
  } | null;
  reviewer: {
    id: number;
    name: string;
  } | null;
}

export interface ScheduleSlotSummary {
  room: RoomSummary | null;
  day_of_week: number;
  day_name: string;
  start_time: string;
  end_time: string;
  duration_slots: number | null;
}

export interface ActiveScheduleChangeBrief {
  id: number;
  change_type: 'temporary' | 'permanent';
  status: string;
  target_date: string | null;
  target_day_of_week: number;
  target_day_name: string;
  target_start_time: string;
  target_end_time: string;
  target_room: RoomSummary | null;
  is_merge_request: boolean;
  host_pj_status: string;
}

export interface MyEffectiveScheduleItem {
  schedule_entry_id: number;
  schedule_requirement_id: number;
  academic_period: AcademicPeriodSummary | null;
  course: CourseSummary | null;
  lecturer: LecturerSummary | null;
  student_class: StudentClassSummary | null;
  original_slot: ScheduleSlotSummary;
  effective_slot: ScheduleSlotSummary;
  has_active_permanent_move: boolean;
  active_changes: ActiveScheduleChangeBrief[];
}

export interface MergeCandidate {
  host_schedule_entry_id: number;
  host_schedule_change_id: number | null;
  host_class_name: string | null;
  course_code: string | null;
  course_name: string | null;
  lecturer_name: string | null;
  lecturer_nip: string | null;
  combined_student_count: number;
  room_capacity: number;
  has_host_pj: boolean;
  host_pj_name: string | null;
}

export interface ScheduleChangeConfirmationProof {
  original_filename: string;
  note: string | null;
  download_url: string;
}

export interface ScheduleChangeItem {
  id: number;
  schedule_entry_id: number;
  schedule_requirement_id: number;
  change_type: 'temporary' | 'permanent';
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired';
  target_date: string | null;
  target_day_of_week: number;
  target_day_name: string;
  target_start_time: string;
  target_end_time: string;
  time_input_mode: 'slot' | 'manual';
  reason?: string | null;
  notes: string | null;
  confirmation_proof?: ScheduleChangeConfirmationProof | null;
  is_merge_request: boolean;
  merge_target_entry_id: number | null;
  merge_target_change_id: number | null;
  host_pj_user_id: number | null;
  host_pj_status: 'not_required' | 'pending' | 'approved' | 'rejected';
  host_pj_responded_at: string | null;
  host_pj_rejection_reason: string | null;
  effective_from: string | null;
  effective_until: string | null;
  rejection_reason: string | null;
  expires_at: string | null;
  midpoint_reminded_at: string | null;
  reviewed_at: string | null;
  created_at: string | null;
  is_from_archived_run: boolean;
  requester: {
    id: number;
    name: string;
    email: string;
    nim_nip: string | null;
    study_program: StudyProgramSummary | null;
  } | null;
  host_pj: {
    id: number;
    name: string;
    nim_nip: string | null;
  } | null;
  target_room: RoomSummary | null;
  original_slot: ScheduleSlotSummary | null;
  course: CourseSummary | null;
  lecturer: LecturerSummary | null;
  student_class: StudentClassSummary | null;
  host_class: StudentClassSummary | null;
  reviewer: {
    id: number;
    name: string;
  } | null;
}

export interface SubmitScheduleChangePayload {
  schedule_entry_id: number;
  change_type: 'temporary' | 'permanent';
  target_room_id: number;
  target_date?: string | null;
  target_day_of_week?: number | null;
  time_input_mode: 'slot' | 'manual';
  time_slot_ids?: number[];
  target_start_time?: string;
  target_end_time?: string;
  reason?: string | null;
  notes?: string | null;
  confirmation_proof?: File | null;
  confirmation_proof_note?: string | null;
  skip_break?: boolean;
  replace_existing_temporary?: boolean;
}

export interface AppNotificationItem {
  id: string;
  type: string;
  data: {
    title?: string;
    message?: string;
    type?: string;
    schedule_change_id?: number;
    pj_assignment_id?: number;
    status?: string;
    host_pj_status?: string;
    [key: string]: unknown;
  };
  read_at: string | null;
  created_at: string | null;
}

export const PJ_QUERY_KEYS = {
  requirements: ['pj', 'requirements'] as const,
  assignment: ['pj', 'assignment'] as const,
  mySchedules: ['pj', 'my-schedules'] as const,
  roomAvailability: (
    roomId: number,
    mode: 'date' | 'day_of_week',
    value: string | number,
  ) => ['rooms', roomId, 'availability', mode, value] as const,
  scheduleChanges: ['pj', 'schedule-changes'] as const,
  mergeRequests: ['pj', 'merge-requests'] as const,
  notifications: ['notifications'] as const,
};

export const DEMO_PJ_USER: AuthUser = {
  id: 2,
  name: 'Alya Rahmadani',
  email: 'mahasiswa@upi.edu',
  role: 'student',
  nim_nip: '2201024',
  study_program_id: 1,
  study_program: {
    id: 1,
    code: 'RPL',
    name: 'Rekayasa Perangkat Lunak',
    degree: 'S1',
  },
  phone: '081234567890',
  is_active: true,
  active_pj_assignment: {
    id: 1,
    schedule_requirement_id: 1,
    status: 'approved',
    rejection_reason: null,
    course_code: 'RPL301',
    course_name: 'Verifikasi dan Validasi Perangkat Lunak',
    class_name: '5A',
    lecturer_name: 'Dr. Andi Wijaya',
    lecturer_nip: '198701012018011001',
  },
};

export const DEMO_CLAIMABLE_REQUIREMENTS: ClaimableRequirement[] = [
  {
    id: 1,
    academic_period: { id: 1, code: '2026-1', name: 'Ganjil 2026/2027' },
    course: {
      id: 1,
      code: 'RPL301',
      name: 'Verifikasi dan Validasi Perangkat Lunak',
      sks: 3,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    lecturer: { id: 1, nip: '198701012018011001', name: 'Dr. Andi Wijaya' },
    student_class: { id: 1, name: '5A', student_count: 35 },
    has_approved_pj: true,
    approved_pj_name: 'Alya Rahmadani',
  },
  {
    id: 2,
    academic_period: { id: 1, code: '2026-1', name: 'Ganjil 2026/2027' },
    course: {
      id: 1,
      code: 'RPL301',
      name: 'Verifikasi dan Validasi Perangkat Lunak',
      sks: 3,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    lecturer: { id: 1, nip: '198701012018011001', name: 'Dr. Andi Wijaya' },
    student_class: { id: 2, name: '5B', student_count: 34 },
    has_approved_pj: false,
    approved_pj_name: null,
  },
];

export const DEMO_MY_SCHEDULES: MyEffectiveScheduleItem[] = [
  {
    schedule_entry_id: 101,
    schedule_requirement_id: 1,
    academic_period: {
      id: 1,
      code: '2026-1',
      name: 'Ganjil 2026/2027',
      start_date: '2026-09-01',
      end_date: '2027-01-31',
    },
    course: {
      id: 1,
      code: 'RPL301',
      name: 'Verifikasi dan Validasi Perangkat Lunak',
      sks: 3,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    lecturer: { id: 1, nip: '198701012018011001', name: 'Dr. Andi Wijaya' },
    student_class: { id: 1, name: '5A', student_count: 35 },
    original_slot: {
      room: {
        id: 11,
        building_code: 'GD-B',
        building_name: 'Gedung B',
        code: 'B.03.001',
        short_code: 'B3.001',
        name: 'Ruang Perkuliahan',
        floor: 3,
        capacity: 40,
      },
      day_of_week: 1,
      day_name: 'Senin',
      start_time: '07:00',
      end_time: '09:30',
      duration_slots: 3,
    },
    effective_slot: {
      room: {
        id: 11,
        building_code: 'GD-B',
        building_name: 'Gedung B',
        code: 'B.03.001',
        short_code: 'B3.001',
        name: 'Ruang Perkuliahan',
        floor: 3,
        capacity: 40,
      },
      day_of_week: 1,
      day_name: 'Senin',
      start_time: '07:00',
      end_time: '09:30',
      duration_slots: 3,
    },
    has_active_permanent_move: false,
    active_changes: [],
  },
];

export const DEMO_STANDARD_TIME_SLOTS: Omit<
  AvailabilityTimeSlot,
  'day_of_week'
>[] = [
  {
    id: 1,
    slot_order: 1,
    start_time: '07:00',
    end_time: '07:50',
    label: '07:00 - 07:50',
    is_break: false,
  },
  {
    id: 2,
    slot_order: 2,
    start_time: '07:50',
    end_time: '08:40',
    label: '07:50 - 08:40',
    is_break: false,
  },
  {
    id: 3,
    slot_order: 3,
    start_time: '08:40',
    end_time: '09:30',
    label: '08:40 - 09:30',
    is_break: false,
  },
  {
    id: 4,
    slot_order: 4,
    start_time: '09:30',
    end_time: '10:20',
    label: '09:30 - 10:20',
    is_break: false,
  },
  {
    id: 5,
    slot_order: 5,
    start_time: '10:20',
    end_time: '11:10',
    label: '10:20 - 11:10',
    is_break: false,
  },
  {
    id: 6,
    slot_order: 6,
    start_time: '11:10',
    end_time: '12:00',
    label: '11:10 - 12:00',
    is_break: false,
  },
  {
    id: 7,
    slot_order: 7,
    start_time: '12:00',
    end_time: '13:00',
    label: '12:00 - 13:00 (Istirahat)',
    is_break: true,
  },
  {
    id: 8,
    slot_order: 8,
    start_time: '13:00',
    end_time: '13:50',
    label: '13:00 - 13:50',
    is_break: false,
  },
  {
    id: 9,
    slot_order: 9,
    start_time: '13:50',
    end_time: '14:40',
    label: '13:50 - 14:40',
    is_break: false,
  },
  {
    id: 10,
    slot_order: 10,
    start_time: '14:40',
    end_time: '15:30',
    label: '14:40 - 15:30',
    is_break: false,
  },
  {
    id: 11,
    slot_order: 11,
    start_time: '15:30',
    end_time: '16:20',
    label: '15:30 - 16:20',
    is_break: false,
  },
  {
    id: 12,
    slot_order: 12,
    start_time: '16:20',
    end_time: '17:10',
    label: '16:20 - 17:10',
    is_break: false,
  },
  {
    id: 13,
    slot_order: 13,
    start_time: '17:10',
    end_time: '18:00',
    label: '17:10 - 18:00',
    is_break: false,
  },
];

const DEMO_DAY_NAMES: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

export function buildDemoRoomAvailability(
  room: RoomSummary,
  params: { date?: string; day_of_week?: number },
  extraBlocks: RoomScheduleBlock[] = [],
): RoomAvailabilityResponse {
  const mode: 'date' | 'day_of_week' = params.date ? 'date' : 'day_of_week';
  const dateStr = params.date ?? getTodayIsoDate();
  const parsedDay = params.date
    ? (() => {
        const d = new Date(`${dateStr}T00:00:00`).getDay();
        return d === 0 ? 7 : d;
      })()
    : (params.day_of_week ?? 1);

  const timeSlots: AvailabilityTimeSlot[] = DEMO_STANDARD_TIME_SLOTS.map(
    (slot) => ({
      ...slot,
      id: parsedDay * 100 + slot.slot_order,
      day_of_week: parsedDay,
    }),
  );

  return {
    room,
    mode,
    date: mode === 'date' ? dateStr : null,
    day_of_week: parsedDay,
    day_name: DEMO_DAY_NAMES[parsedDay] ?? 'Senin',
    academic_period: {
      id: 1,
      code: '2026-1',
      name: 'Ganjil 2026/2027',
      start_date: '2026-09-01',
      end_date: '2027-01-31',
    },
    schedule_run_id: 1,
    time_slots: timeSlots,
    blocks: extraBlocks,
  };
}

export async function fetchClaimableRequirements(): Promise<
  ClaimableRequirement[]
> {
  if (!shouldUseBackendApi()) {
    return DEMO_CLAIMABLE_REQUIREMENTS;
  }
  const res = await apiRequest<{ data: ClaimableRequirement[] }>(
    '/api/v1/pj/requirements',
  );
  return res.data;
}

export async function fetchMyPjAssignment(): Promise<PjAssignmentItem | null> {
  if (!shouldUseBackendApi()) {
    return {
      id: 1,
      status: 'approved',
      notes: 'PJ Kelas 5A (Demo)',
      rejection_reason: null,
      reviewed_at: null,
      created_at: null,
      user: {
        id: DEMO_PJ_USER.id,
        name: DEMO_PJ_USER.name,
        email: DEMO_PJ_USER.email,
        nim_nip: DEMO_PJ_USER.nim_nip,
        study_program: DEMO_PJ_USER.study_program ?? null,
      },
      schedule_requirement: {
        id: 1,
        academic_period: { id: 1, code: '2026-1', name: 'Ganjil 2026/2027' },
        course: DEMO_CLAIMABLE_REQUIREMENTS[0].course,
        lecturer: DEMO_CLAIMABLE_REQUIREMENTS[0].lecturer,
        student_class: DEMO_CLAIMABLE_REQUIREMENTS[0].student_class,
      },
      reviewer: { id: 1, name: 'Admin Akademik' },
    };
  }
  const res = await apiRequest<{ data: PjAssignmentItem | null }>(
    '/api/v1/pj/assignment',
  );
  return res.data;
}

export async function submitPjAssignment(
  scheduleRequirementId: number,
  notes?: string,
): Promise<PjAssignmentItem> {
  await ensureCsrfCookie();
  const res = await apiRequest<{ data: PjAssignmentItem }>(
    '/api/v1/pj/assignments',
    {
      method: 'POST',
      body: JSON.stringify({
        schedule_requirement_id: scheduleRequirementId,
        notes: notes?.trim() ? notes.trim() : null,
      }),
    },
  );
  return res.data;
}

export async function fetchMySchedules(): Promise<MyEffectiveScheduleItem[]> {
  if (!shouldUseBackendApi()) {
    return DEMO_MY_SCHEDULES;
  }
  const res = await apiRequest<{ data: MyEffectiveScheduleItem[] }>(
    '/api/v1/pj/my-schedules',
  );
  return res.data;
}

export async function releasePjAssignment(assignmentId: number): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest<void>(`/api/v1/pj/assignments/${assignmentId}`, {
    method: 'DELETE',
  });
}

export async function claimPjWithToken(token: string): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest('/api/v1/pj/claim-token', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export interface ClaimedCourseSegment {
  id: number;
  scheduleEntryId?: number | null;
  mataKuliahId?: number | null;
  courseCode?: string | null;
  courseName?: string | null;
  className?: string | null;
  segmenKe?: number;
  badgeLabel?: string | null;
  day: string;
  room?: number;
  roomKode?: string;
  roomLabel: string;
  gedung?: string;
  startTime?: string;
  endTime?: string;
  timeDisplay: string;
}

export async function fetchClaimedCourseSchedule(): Promise<
  ClaimedCourseSegment[]
> {
  const response = await apiRequest<{ data: ClaimedCourseSegment[] }>(
    '/api/v1/pj/claimed-course-schedule',
  );
  return response.data;
}

export async function fetchRoomAvailability(
  roomId: number,
  params: { date?: string; day_of_week?: number },
): Promise<RoomAvailabilityResponse> {
  const search = new URLSearchParams();
  if (params.date) {
    search.set('date', params.date);
  } else if (params.day_of_week !== undefined) {
    search.set('day_of_week', String(params.day_of_week));
  }

  const res = await apiRequest<{ data: RoomAvailabilityResponse }>(
    `/api/v1/rooms/${roomId}/availability?${search.toString()}`,
  );
  return res.data;
}

export async function submitScheduleChange(
  payload: SubmitScheduleChangePayload,
): Promise<ScheduleChangeItem> {
  if (!shouldUseBackendApi()) {
    const schedule =
      DEMO_MY_SCHEDULES.find(
        (s) => s.schedule_entry_id === payload.schedule_entry_id,
      ) ?? DEMO_MY_SCHEDULES[0];
    const dayNum =
      payload.change_type === 'permanent'
        ? (payload.target_day_of_week ?? 1)
        : 1;
    const dayOpt = DAY_OPTIONS_FOR_DEMO[dayNum] ?? 'Senin';
    const nextId =
      demoScheduleChangesState.reduce(
        (max, item) => Math.max(max, item.id),
        300,
      ) + 1;
    const created: ScheduleChangeItem = {
      id: nextId,
      schedule_entry_id: payload.schedule_entry_id,
      schedule_requirement_id: schedule.schedule_requirement_id,
      change_type: payload.change_type,
      status: 'pending',
      target_date: payload.target_date ?? null,
      target_day_of_week:
        payload.change_type === 'permanent'
          ? dayNum
          : schedule.effective_slot.day_of_week,
      target_day_name: dayOpt,
      target_start_time: payload.target_start_time ?? '07:00',
      target_end_time: payload.target_end_time ?? '08:40',
      time_input_mode: payload.time_input_mode,
      reason: payload.reason ?? '',
      notes: payload.notes ?? null,
      confirmation_proof: payload.confirmation_proof
        ? {
            original_filename: payload.confirmation_proof.name,
            note: payload.confirmation_proof_note ?? null,
            download_url: '#',
          }
        : null,
      is_merge_request: false,
      merge_target_entry_id: null,
      merge_target_change_id: null,
      host_pj_user_id: null,
      host_pj_status: 'not_required',
      host_pj_responded_at: null,
      host_pj_rejection_reason: null,
      effective_from: null,
      effective_until: null,
      rejection_reason: null,
      expires_at: computeTargetStartExpiryIso(
        payload.change_type,
        payload.target_date ?? null,
        payload.change_type === 'permanent'
          ? dayNum
          : schedule.effective_slot.day_of_week,
        payload.target_start_time ?? '07:00',
        Date.now(),
      ),
      midpoint_reminded_at: null,
      reviewed_at: null,
      created_at: new Date().toISOString(),
      is_from_archived_run: false,
      requester: {
        id: DEMO_PJ_USER.id,
        name: DEMO_PJ_USER.name,
        email: DEMO_PJ_USER.email,
        nim_nip: DEMO_PJ_USER.nim_nip,
        study_program: {
          id: 1,
          code: 'RPL',
          name: 'Rekayasa Perangkat Lunak',
        },
      },
      host_pj: null,
      target_room: {
        id: payload.target_room_id,
        building_code: 'GD-B',
        building_name: 'Gedung B',
        code: `R-${payload.target_room_id}`,
        short_code: `R${payload.target_room_id}`,
        name: `Ruang #${payload.target_room_id}`,
        floor: 3,
        capacity: 40,
      },
      original_slot: schedule.original_slot,
      course: schedule.course,
      lecturer: schedule.lecturer,
      student_class: schedule.student_class,
      host_class: null,
      reviewer: null,
    };
    if (
      payload.change_type === 'temporary' &&
      payload.replace_existing_temporary &&
      payload.target_date
    ) {
      const targetWeekKey = getIsoWeekKey(payload.target_date);
      const nowMs = Date.now();
      demoScheduleChangesState = demoScheduleChangesState.map((item) => {
        if (
          item.schedule_entry_id === payload.schedule_entry_id &&
          item.change_type === 'temporary' &&
          item.target_date &&
          getIsoWeekKey(item.target_date) === targetWeekKey &&
          isUpcomingTemporaryChange(item, nowMs) &&
          (item.status === 'approved' || item.status === 'pending')
        ) {
          return { ...item, status: 'cancelled' };
        }
        return item;
      });
    }
    demoScheduleChangesState = [created, ...demoScheduleChangesState];
    return created;
  }

  await ensureCsrfCookie();
  if (payload.confirmation_proof) {
    const formData = new FormData();
    formData.append('schedule_entry_id', String(payload.schedule_entry_id));
    formData.append('change_type', payload.change_type);
    formData.append('target_room_id', String(payload.target_room_id));
    if (payload.target_date) {
      formData.append('target_date', payload.target_date);
    }
    if (
      payload.target_day_of_week !== undefined &&
      payload.target_day_of_week !== null
    ) {
      formData.append('target_day_of_week', String(payload.target_day_of_week));
    }
    formData.append('time_input_mode', payload.time_input_mode);
    if (payload.time_slot_ids) {
      for (const slotId of payload.time_slot_ids) {
        formData.append('time_slot_ids[]', String(slotId));
      }
    }
    if (payload.target_start_time) {
      formData.append('target_start_time', payload.target_start_time);
    }
    if (payload.target_end_time) {
      formData.append('target_end_time', payload.target_end_time);
    }
    formData.append('reason', payload.reason ?? '');
    if (payload.notes) {
      formData.append('notes', payload.notes);
    }
    formData.append('confirmation_proof', payload.confirmation_proof);
    if (payload.confirmation_proof_note) {
      formData.append(
        'confirmation_proof_note',
        payload.confirmation_proof_note,
      );
    }
    if (payload.skip_break !== undefined) {
      formData.append('skip_break', payload.skip_break ? '1' : '0');
    }
    if (payload.replace_existing_temporary) {
      formData.append('replace_existing_temporary', '1');
    }
    const res = await apiRequest<{ data: ScheduleChangeItem }>(
      '/api/v1/pj/schedule-changes',
      {
        method: 'POST',
        body: formData,
      },
    );
    return res.data;
  }

  const res = await apiRequest<{ data: ScheduleChangeItem }>(
    '/api/v1/pj/schedule-changes',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

const DAY_OPTIONS_FOR_DEMO: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

export async function submitMergeRequest(
  payload: SubmitScheduleChangePayload,
): Promise<ScheduleChangeItem> {
  if (!shouldUseBackendApi()) {
    const schedule =
      DEMO_MY_SCHEDULES.find(
        (s) => s.schedule_entry_id === payload.schedule_entry_id,
      ) ?? DEMO_MY_SCHEDULES[0];
    const nextId =
      demoScheduleChangesState.reduce(
        (max, item) => Math.max(max, item.id),
        400,
      ) + 1;
    const created: ScheduleChangeItem = {
      id: nextId,
      schedule_entry_id: payload.schedule_entry_id,
      schedule_requirement_id: schedule.schedule_requirement_id,
      change_type: payload.change_type,
      status: 'approved',
      target_date: payload.target_date ?? null,
      target_day_of_week:
        payload.target_day_of_week ?? schedule.effective_slot.day_of_week,
      target_day_name: 'Senin',
      target_start_time: payload.target_start_time ?? '07:00',
      target_end_time: payload.target_end_time ?? '08:40',
      time_input_mode: payload.time_input_mode,
      reason: payload.reason ?? '',
      notes: payload.notes ?? null,
      is_merge_request: true,
      merge_target_entry_id: null,
      merge_target_change_id: null,
      host_pj_user_id: 5,
      host_pj_status: 'pending',
      host_pj_responded_at: null,
      host_pj_rejection_reason: null,
      effective_from:
        payload.change_type === 'permanent'
          ? new Date().toISOString().slice(0, 10)
          : null,
      effective_until: null,
      rejection_reason: null,
      expires_at: null,
      midpoint_reminded_at: null,
      reviewed_at: null,
      created_at: new Date().toISOString(),
      is_from_archived_run: false,
      requester: {
        id: DEMO_PJ_USER.id,
        name: DEMO_PJ_USER.name,
        email: DEMO_PJ_USER.email,
        nim_nip: DEMO_PJ_USER.nim_nip,
        study_program: {
          id: 1,
          code: 'RPL',
          name: 'Rekayasa Perangkat Lunak',
        },
      },
      host_pj: { id: 5, name: 'Bima Pratama', nim_nip: '2201055' },
      target_room: schedule.effective_slot.room,
      original_slot: schedule.original_slot,
      course: schedule.course,
      lecturer: schedule.lecturer,
      student_class: schedule.student_class,
      host_class: { id: 2, name: '5B', student_count: 34 },
      reviewer: null,
    };
    if (
      payload.change_type === 'temporary' &&
      payload.replace_existing_temporary &&
      payload.target_date
    ) {
      const targetWeekKey = getIsoWeekKey(payload.target_date);
      const nowMs = Date.now();
      demoScheduleChangesState = demoScheduleChangesState.map((item) => {
        if (
          item.schedule_entry_id === payload.schedule_entry_id &&
          item.change_type === 'temporary' &&
          item.target_date &&
          getIsoWeekKey(item.target_date) === targetWeekKey &&
          isUpcomingTemporaryChange(item, nowMs) &&
          (item.status === 'approved' || item.status === 'pending')
        ) {
          return { ...item, status: 'cancelled' };
        }
        return item;
      });
    }
    demoScheduleChangesState = [created, ...demoScheduleChangesState];
    return created;
  }

  await ensureCsrfCookie();
  const res = await apiRequest<{ data: ScheduleChangeItem }>(
    '/api/v1/pj/schedule-changes/merge',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export const DEMO_MY_SCHEDULE_CHANGES: ScheduleChangeItem[] = [
  {
    id: 301,
    schedule_entry_id: 101,
    schedule_requirement_id: 1,
    change_type: 'temporary',
    status: 'approved',
    target_date: '2026-12-18',
    target_day_of_week: 5,
    target_day_name: 'Jumat',
    target_start_time: '13:00',
    target_end_time: '15:30',
    time_input_mode: 'slot',
    reason: 'Penggantian pertemuan karena dosen menghadiri seminar nasional.',
    notes: 'Membutuhkan proyektor dan papan tulis.',
    is_merge_request: false,
    merge_target_entry_id: null,
    merge_target_change_id: null,
    host_pj_user_id: null,
    host_pj_status: 'not_required',
    host_pj_responded_at: null,
    host_pj_rejection_reason: null,
    effective_from: null,
    effective_until: null,
    rejection_reason: null,
    expires_at: null,
    midpoint_reminded_at: null,
    reviewed_at: null,
    created_at: '2026-11-30T09:15:00+07:00',
    is_from_archived_run: false,
    requester: {
      id: DEMO_PJ_USER.id,
      name: DEMO_PJ_USER.name,
      email: DEMO_PJ_USER.email,
      nim_nip: DEMO_PJ_USER.nim_nip,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    host_pj: null,
    target_room: {
      id: 22,
      building_code: 'GD-E',
      building_name: 'Gedung E',
      code: 'E.01.000',
      short_code: 'E1.000',
      name: 'Ruang Aula Pertemuan',
      floor: 1,
      capacity: 80,
    },
    original_slot: DEMO_MY_SCHEDULES[0].original_slot,
    course: DEMO_MY_SCHEDULES[0].course,
    lecturer: DEMO_MY_SCHEDULES[0].lecturer,
    student_class: DEMO_MY_SCHEDULES[0].student_class,
    host_class: null,
    reviewer: null,
  },
  {
    id: 302,
    schedule_entry_id: 101,
    schedule_requirement_id: 1,
    change_type: 'permanent',
    status: 'approved',
    target_date: null,
    target_day_of_week: 2,
    target_day_name: 'Selasa',
    target_start_time: '09:30',
    target_end_time: '12:00',
    time_input_mode: 'slot',
    reason: 'Penyesuaian ruang lab agar praktik verifikasi berjalan efektif.',
    notes: null,
    is_merge_request: false,
    merge_target_entry_id: null,
    merge_target_change_id: null,
    host_pj_user_id: null,
    host_pj_status: 'not_required',
    host_pj_responded_at: null,
    host_pj_rejection_reason: null,
    effective_from: '2026-11-25',
    effective_until: '2027-01-31',
    rejection_reason: null,
    expires_at: '2026-11-28T17:00:00+07:00',
    midpoint_reminded_at: null,
    reviewed_at: '2026-11-25T14:20:00+07:00',
    created_at: '2026-11-24T10:00:00+07:00',
    is_from_archived_run: false,
    requester: {
      id: DEMO_PJ_USER.id,
      name: DEMO_PJ_USER.name,
      email: DEMO_PJ_USER.email,
      nim_nip: DEMO_PJ_USER.nim_nip,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    host_pj: null,
    target_room: {
      id: 14,
      building_code: 'GD-B',
      building_name: 'Gedung B',
      code: 'B.03.004',
      short_code: 'B3.004',
      name: 'Lab Rekayasa Perangkat Lunak',
      floor: 3,
      capacity: 42,
    },
    original_slot: DEMO_MY_SCHEDULES[0].original_slot,
    course: DEMO_MY_SCHEDULES[0].course,
    lecturer: DEMO_MY_SCHEDULES[0].lecturer,
    student_class: DEMO_MY_SCHEDULES[0].student_class,
    host_class: null,
    reviewer: { id: 1, name: 'Admin Akademik' },
  },
  {
    id: 303,
    schedule_entry_id: 101,
    schedule_requirement_id: 1,
    change_type: 'temporary',
    status: 'cancelled',
    target_date: '2026-11-20',
    target_day_of_week: 5,
    target_day_name: 'Jumat',
    target_start_time: '13:00',
    target_end_time: '15:30',
    time_input_mode: 'manual',
    reason: 'Kuliah tamu dibatalkan karena jadwal narasumber bergeser.',
    notes: null,
    is_merge_request: false,
    merge_target_entry_id: null,
    merge_target_change_id: null,
    host_pj_user_id: null,
    host_pj_status: 'not_required',
    host_pj_responded_at: null,
    host_pj_rejection_reason: null,
    effective_from: null,
    effective_until: null,
    rejection_reason: null,
    expires_at: null,
    midpoint_reminded_at: null,
    reviewed_at: null,
    created_at: '2026-11-17T08:40:00+07:00',
    is_from_archived_run: false,
    requester: {
      id: DEMO_PJ_USER.id,
      name: DEMO_PJ_USER.name,
      email: DEMO_PJ_USER.email,
      nim_nip: DEMO_PJ_USER.nim_nip,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    host_pj: null,
    target_room: {
      id: 22,
      building_code: 'GD-E',
      building_name: 'Gedung E',
      code: 'E.01.000',
      short_code: 'E1.000',
      name: 'Ruang Aula Pertemuan',
      floor: 1,
      capacity: 80,
    },
    original_slot: DEMO_MY_SCHEDULES[0].original_slot,
    course: DEMO_MY_SCHEDULES[0].course,
    lecturer: DEMO_MY_SCHEDULES[0].lecturer,
    student_class: DEMO_MY_SCHEDULES[0].student_class,
    host_class: null,
    reviewer: null,
  },
  {
    id: 304,
    schedule_entry_id: 101,
    schedule_requirement_id: 1,
    change_type: 'temporary',
    status: 'expired',
    target_date: '2026-11-12',
    target_day_of_week: 4,
    target_day_name: 'Kamis',
    target_start_time: '07:50',
    target_end_time: '09:30',
    time_input_mode: 'slot',
    reason: 'Pengajuan pengganti pertemuan awal semester.',
    notes: null,
    is_merge_request: false,
    merge_target_entry_id: null,
    merge_target_change_id: null,
    host_pj_user_id: null,
    host_pj_status: 'not_required',
    host_pj_responded_at: null,
    host_pj_rejection_reason: null,
    effective_from: null,
    effective_until: null,
    rejection_reason: null,
    expires_at: '2026-11-11T17:00:00+07:00',
    midpoint_reminded_at: '2026-11-10T09:00:00+07:00',
    reviewed_at: null,
    created_at: '2026-11-08T10:00:00+07:00',
    is_from_archived_run: true,
    requester: {
      id: DEMO_PJ_USER.id,
      name: DEMO_PJ_USER.name,
      email: DEMO_PJ_USER.email,
      nim_nip: DEMO_PJ_USER.nim_nip,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    host_pj: null,
    target_room: {
      id: 12,
      building_code: 'GD-B',
      building_name: 'Gedung B',
      code: 'B.03.002',
      short_code: 'B3.002',
      name: 'Ruang Kuliah 302',
      floor: 3,
      capacity: 40,
    },
    original_slot: DEMO_MY_SCHEDULES[0].original_slot,
    course: DEMO_MY_SCHEDULES[0].course,
    lecturer: DEMO_MY_SCHEDULES[0].lecturer,
    student_class: DEMO_MY_SCHEDULES[0].student_class,
    host_class: null,
    reviewer: null,
  },
];

export const DEMO_MERGE_REQUESTS: ScheduleChangeItem[] = [
  {
    id: 401,
    schedule_entry_id: 205,
    schedule_requirement_id: 2,
    change_type: 'temporary',
    status: 'pending',
    target_date: '2026-12-10',
    target_day_of_week: 4,
    target_day_name: 'Kamis',
    target_start_time: '07:00',
    target_end_time: '09:30',
    time_input_mode: 'slot',
    reason:
      'Kuliah gabungan pembahasan studi kasus pengujian otomatis bersama Dr. Andi Wijaya.',
    notes: 'Kelas 5B siap menyesuaikan tempat duduk.',
    is_merge_request: true,
    merge_target_entry_id: 101,
    merge_target_change_id: null,
    host_pj_user_id: DEMO_PJ_USER.id,
    host_pj_status: 'pending',
    host_pj_responded_at: null,
    host_pj_rejection_reason: null,
    effective_from: null,
    effective_until: null,
    rejection_reason: null,
    expires_at: '2026-12-03T17:00:00+07:00',
    midpoint_reminded_at: null,
    reviewed_at: null,
    created_at: '2026-11-30T10:30:00+07:00',
    is_from_archived_run: false,
    requester: {
      id: 5,
      name: 'Bima Pratama',
      email: 'pj.5b@friday.upi.edu',
      nim_nip: '2201055',
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    host_pj: {
      id: DEMO_PJ_USER.id,
      name: DEMO_PJ_USER.name,
      nim_nip: DEMO_PJ_USER.nim_nip,
    },
    target_room: {
      id: 22,
      building_code: 'GD-E',
      building_name: 'Gedung E',
      code: 'E.01.000',
      short_code: 'E1.000',
      name: 'Ruang Aula Pertemuan',
      floor: 1,
      capacity: 80,
    },
    original_slot: {
      room: {
        id: 12,
        building_code: 'GD-B',
        building_name: 'Gedung B',
        code: 'B.03.002',
        short_code: 'B3.002',
        name: 'Ruang Perkuliahan 302',
        floor: 3,
        capacity: 40,
      },
      day_of_week: 2,
      day_name: 'Selasa',
      start_time: '13:00',
      end_time: '15:30',
      duration_slots: 3,
    },
    course: DEMO_MY_SCHEDULES[0].course,
    lecturer: DEMO_MY_SCHEDULES[0].lecturer,
    student_class: { id: 2, name: '5B', student_count: 34 },
    host_class: { id: 1, name: '5A', student_count: 35 },
    reviewer: null,
  },
  {
    id: 402,
    schedule_entry_id: 206,
    schedule_requirement_id: 3,
    change_type: 'temporary',
    status: 'approved',
    target_date: '2026-11-26',
    target_day_of_week: 4,
    target_day_name: 'Kamis',
    target_start_time: '09:30',
    target_end_time: '12:00',
    time_input_mode: 'slot',
    reason: 'Review persiapan presentasi proyek akhir.',
    notes: null,
    is_merge_request: true,
    merge_target_entry_id: 101,
    merge_target_change_id: null,
    host_pj_user_id: DEMO_PJ_USER.id,
    host_pj_status: 'approved',
    host_pj_responded_at: '2026-11-23T14:00:00+07:00',
    host_pj_rejection_reason: null,
    effective_from: '2026-11-26',
    effective_until: '2026-11-26',
    rejection_reason: null,
    expires_at: '2026-11-25T17:00:00+07:00',
    midpoint_reminded_at: null,
    reviewed_at: '2026-11-24T09:15:00+07:00',
    created_at: '2026-11-22T11:20:00+07:00',
    is_from_archived_run: false,
    requester: {
      id: 6,
      name: 'Nadia Kusuma',
      email: 'pj.5c@friday.upi.edu',
      nim_nip: '2201088',
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    host_pj: {
      id: DEMO_PJ_USER.id,
      name: DEMO_PJ_USER.name,
      nim_nip: DEMO_PJ_USER.nim_nip,
    },
    target_room: {
      id: 22,
      building_code: 'GD-E',
      building_name: 'Gedung E',
      code: 'E.01.000',
      short_code: 'E1.000',
      name: 'Ruang Aula Pertemuan',
      floor: 1,
      capacity: 80,
    },
    original_slot: {
      room: {
        id: 13,
        building_code: 'GD-B',
        building_name: 'Gedung B',
        code: 'B.03.003',
        short_code: 'B3.003',
        name: 'Ruang Perkuliahan 303',
        floor: 3,
        capacity: 40,
      },
      day_of_week: 3,
      day_name: 'Rabu',
      start_time: '09:30',
      end_time: '12:00',
      duration_slots: 3,
    },
    course: DEMO_MY_SCHEDULES[0].course,
    lecturer: DEMO_MY_SCHEDULES[0].lecturer,
    student_class: { id: 3, name: '5C', student_count: 31 },
    host_class: { id: 1, name: '5A', student_count: 35 },
    reviewer: { id: 1, name: 'Admin Akademik' },
  },
];

export const DEMO_NOTIFICATIONS: AppNotificationItem[] = [
  {
    id: 'notif-merge-401',
    type: 'App\\Modules\\ScheduleChanges\\Notifications\\MergeRequestNotification',
    data: {
      type: 'merge_request_received',
      title: 'Permintaan Gabung Kelas Masuk',
      message:
        'PJ Kelas 5B (Bima Pratama) mengajukan penggabungan kelas ke jadwal RPL301 Anda pada 10 Des 2026.',
      schedule_change_id: 401,
    },
    read_at: null,
    created_at: '2026-11-30T10:31:00+07:00',
  },
  {
    id: 'notif-change-302',
    type: 'App\\Modules\\ScheduleChanges\\Notifications\\ScheduleChangeStatusNotification',
    data: {
      type: 'schedule_change_approved',
      title: 'Perubahan Jadwal Permanen Disetujui',
      message:
        'Pengajuan pindah permanen RPL301 Kelas 5A ke B3.004 telah disetujui oleh Admin Akademik.',
      schedule_change_id: 302,
    },
    read_at: '2026-11-26T08:00:00+07:00',
    created_at: '2026-11-25T14:21:00+07:00',
  },
];

let demoScheduleChangesState: ScheduleChangeItem[] = [
  ...DEMO_MY_SCHEDULE_CHANGES,
];
let demoMergeRequestsState: ScheduleChangeItem[] = [...DEMO_MERGE_REQUESTS];
let demoNotificationsState: AppNotificationItem[] = [...DEMO_NOTIFICATIONS];

export async function fetchMyScheduleChanges(filters?: {
  status?: string;
  change_type?: string;
}): Promise<ScheduleChangeItem[]> {
  if (!shouldUseBackendApi()) {
    return demoScheduleChangesState.filter((item) => {
      if (filters?.status && item.status !== filters.status) return false;
      if (filters?.change_type && item.change_type !== filters.change_type) {
        return false;
      }
      return true;
    });
  }

  const search = new URLSearchParams();
  if (filters?.status) search.set('status', filters.status);
  if (filters?.change_type) search.set('change_type', filters.change_type);
  const qs = search.toString();

  const res = await apiRequest<{ data: ScheduleChangeItem[] }>(
    `/api/v1/pj/schedule-changes${qs ? `?${qs}` : ''}`,
  );
  return res.data;
}

export async function cancelScheduleChange(
  id: number,
): Promise<ScheduleChangeItem> {
  if (!shouldUseBackendApi()) {
    let updated: ScheduleChangeItem | null = null;
    demoScheduleChangesState = demoScheduleChangesState.map((item) => {
      if (item.id === id) {
        updated = { ...item, status: 'cancelled' };
        return updated;
      }
      return item;
    });
    if (!updated) {
      throw new Error('Pengajuan tidak ditemukan pada data demo.');
    }
    return updated;
  }

  await ensureCsrfCookie();
  const res = await apiRequest<{ data: ScheduleChangeItem }>(
    `/api/v1/pj/schedule-changes/${id}/cancel`,
    { method: 'POST' },
  );
  return res.data;
}

export async function fetchMergeRequests(filters?: {
  host_pj_status?: string;
}): Promise<ScheduleChangeItem[]> {
  if (!shouldUseBackendApi()) {
    return demoMergeRequestsState.filter((item) => {
      if (
        filters?.host_pj_status &&
        item.host_pj_status !== filters.host_pj_status
      ) {
        return false;
      }
      return true;
    });
  }

  const search = new URLSearchParams();
  if (filters?.host_pj_status) {
    search.set('host_pj_status', filters.host_pj_status);
  }
  const qs = search.toString();

  const res = await apiRequest<{ data: ScheduleChangeItem[] }>(
    `/api/v1/pj/merge-requests${qs ? `?${qs}` : ''}`,
  );
  return res.data;
}

export async function respondToMergeRequest(
  id: number,
  decision: 'approved' | 'rejected',
  rejectionReason?: string,
): Promise<ScheduleChangeItem> {
  if (!shouldUseBackendApi()) {
    const nowIso = new Date().toISOString();
    let updated: ScheduleChangeItem | null = null;
    demoMergeRequestsState = demoMergeRequestsState.map((item) => {
      if (item.id === id) {
        updated = {
          ...item,
          host_pj_status: decision,
          host_pj_responded_at: nowIso,
          host_pj_rejection_reason:
            decision === 'rejected' ? (rejectionReason ?? null) : null,
          status: decision === 'rejected' ? 'rejected' : item.status,
          rejection_reason:
            decision === 'rejected'
              ? `Ditolak oleh PJ kelas penghuni: ${rejectionReason ?? ''}`
              : item.rejection_reason,
        };
        return updated;
      }
      return item;
    });
    if (!updated) {
      throw new Error('Permintaan gabung kelas tidak ditemukan.');
    }
    return updated;
  }

  await ensureCsrfCookie();
  const res = await apiRequest<{ data: ScheduleChangeItem }>(
    `/api/v1/pj/merge-requests/${id}/respond`,
    {
      method: 'POST',
      body: JSON.stringify({
        decision,
        rejection_reason:
          decision === 'rejected' ? (rejectionReason ?? '') : null,
      }),
    },
  );
  return res.data;
}

export async function fetchNotifications(): Promise<AppNotificationItem[]> {
  if (!shouldUseBackendApi()) {
    return demoNotificationsState;
  }
  const res = await apiRequest<{ data: AppNotificationItem[] }>(
    '/api/v1/notifications',
  );
  return res.data;
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!shouldUseBackendApi()) {
    const nowIso = new Date().toISOString();
    demoNotificationsState = demoNotificationsState.map((n) =>
      n.id === id ? { ...n, read_at: n.read_at ?? nowIso } : n,
    );
    return;
  }

  await ensureCsrfCookie();
  await apiRequest<void>(`/api/v1/notifications/${id}/read`, {
    method: 'POST',
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  if (!shouldUseBackendApi()) {
    const nowIso = new Date().toISOString();
    demoNotificationsState = demoNotificationsState.map((n) => ({
      ...n,
      read_at: n.read_at ?? nowIso,
    }));
    return;
  }

  await ensureCsrfCookie();
  await apiRequest<void>('/api/v1/notifications/read-all', {
    method: 'POST',
  });
}
