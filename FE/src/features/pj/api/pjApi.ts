import { apiRequest, ensureCsrfCookie } from '../../../shared/api/client';
import {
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

export async function fetchClaimableRequirements(): Promise<
  ClaimableRequirement[]
> {
  const res = await apiRequest<{ data: ClaimableRequirement[] }>(
    '/api/v1/pj/requirements',
  );
  return res.data;
}

export async function fetchMyPjAssignment(): Promise<PjAssignmentItem | null> {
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

export async function submitMergeRequest(
  payload: SubmitScheduleChangePayload,
): Promise<ScheduleChangeItem> {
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

export async function fetchMyScheduleChanges(filters?: {
  status?: string;
  change_type?: string;
}): Promise<ScheduleChangeItem[]> {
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
  const res = await apiRequest<{ data: AppNotificationItem[] }>(
    '/api/v1/notifications',
  );
  return res.data;
}

export async function markNotificationRead(id: string): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest<void>(`/api/v1/notifications/${id}/read`, {
    method: 'POST',
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest<void>('/api/v1/notifications/read-all', {
    method: 'POST',
  });
}
