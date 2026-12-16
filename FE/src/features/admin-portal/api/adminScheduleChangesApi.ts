import {
  apiRequest,
  ensureCsrfCookie,
  shouldUseBackendApi,
} from '../../../shared/api/client';
import type { PjAssignmentItem, ScheduleChangeItem } from '../../pj';

export interface ScheduleChangeDeadlineSetting {
  approval_deadline_business_days: number;
  updated_at: string | null;
  updated_by: {
    id: number;
    name: string;
  } | null;
}

export type AdminScheduleSortOrder = 'newest' | 'oldest';

export const ADMIN_SCHEDULE_QUERY_KEYS = {
  pjAssignments: (status: string) =>
    ['admin', 'pj-assignments', status] as const,
  scheduleChanges: (
    isMerge: boolean,
    status: string,
    changeType: string,
    sort: AdminScheduleSortOrder = 'newest',
  ) =>
    ['admin', 'schedule-changes', isMerge, status, changeType, sort] as const,
  settings: ['admin', 'settings', 'schedule-changes'] as const,
  allPrefix: ['admin'] as const,
};

export const DEMO_ADMIN_PJ_ASSIGNMENTS: PjAssignmentItem[] = [
  {
    id: 101,
    status: 'pending',
    notes: 'Ketua Kelas 5B Semester Ganjil 2026/2027',
    rejection_reason: null,
    reviewed_at: null,
    created_at: '2026-11-30T08:30:00+07:00',
    user: {
      id: 5,
      name: 'Bima Pratama',
      email: 'pj.5b@friday.upi.edu',
      nim_nip: '2201055',
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    schedule_requirement: {
      id: 2,
      academic_period: { id: 1, code: '2026-1', name: 'Ganjil 2026/2027' },
      course: {
        id: 1,
        code: 'RPL301',
        name: 'Verifikasi dan Validasi Perangkat Lunak',
        sks: 3,
        study_program: {
          id: 1,
          code: 'RPL',
          name: 'Rekayasa Perangkat Lunak',
        },
      },
      lecturer: { id: 1, nip: '198701012018011001', name: 'Dr. Andi Wijaya' },
      student_class: { id: 2, name: '5B', student_count: 34 },
    },
    reviewer: null,
  },
  {
    id: 102,
    status: 'approved',
    notes: 'PJ Kelas 5A terverifikasi',
    rejection_reason: null,
    reviewed_at: '2026-11-28T10:15:00+07:00',
    created_at: '2026-11-27T09:00:00+07:00',
    user: {
      id: 2,
      name: 'Alya Rahmadani',
      email: 'pj.rpl@friday.upi.edu',
      nim_nip: '2201024',
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    schedule_requirement: {
      id: 1,
      academic_period: { id: 1, code: '2026-1', name: 'Ganjil 2026/2027' },
      course: {
        id: 1,
        code: 'RPL301',
        name: 'Verifikasi dan Validasi Perangkat Lunak',
        sks: 3,
        study_program: {
          id: 1,
          code: 'RPL',
          name: 'Rekayasa Perangkat Lunak',
        },
      },
      lecturer: { id: 1, nip: '198701012018011001', name: 'Dr. Andi Wijaya' },
      student_class: { id: 1, name: '5A', student_count: 35 },
    },
    reviewer: { id: 1, name: 'Admin Akademik' },
  },
];

export const DEMO_ADMIN_SCHEDULE_CHANGES: ScheduleChangeItem[] = [
  {
    id: 501,
    schedule_entry_id: 101,
    schedule_requirement_id: 1,
    change_type: 'temporary',
    status: 'pending',
    target_date: '2026-12-09',
    target_day_of_week: 3,
    target_day_name: 'Rabu',
    target_start_time: '13:00',
    target_end_time: '15:30',
    time_input_mode: 'slot',
    reason: 'Penggantian pertemuan karena jadwal ujian sertifikasi mahasiswa.',
    notes: 'Ruang Aula Gedung E kosong.',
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
    expires_at: '2026-12-03T17:00:00+07:00',
    midpoint_reminded_at: null,
    reviewed_at: null,
    created_at: '2026-11-30T09:15:00+07:00',
    is_from_archived_run: false,
    requester: {
      id: 2,
      name: 'Alya Rahmadani',
      email: 'pj.rpl@friday.upi.edu',
      nim_nip: '2201024',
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
    original_slot: {
      room: {
        id: 11,
        building_code: 'GD-B',
        building_name: 'Gedung B',
        code: 'B.03.001',
        short_code: 'B3.001',
        name: 'Ruang Perkuliahan',
        floor: 3,
      },
      day_of_week: 1,
      day_name: 'Senin',
      start_time: '07:00',
      end_time: '09:30',
      duration_slots: 3,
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
    host_class: null,
    reviewer: null,
  },
];

export const DEMO_ADMIN_MERGE_REQUESTS: ScheduleChangeItem[] = [
  {
    id: 601,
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
    reason: 'Kuliah gabungan pembahasan studi kasus pengujian otomatis.',
    notes: null,
    is_merge_request: true,
    merge_target_entry_id: 101,
    merge_target_change_id: null,
    host_pj_user_id: 2,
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
    host_pj: { id: 2, name: 'Alya Rahmadani', nim_nip: '2201024' },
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
      },
      day_of_week: 2,
      day_name: 'Selasa',
      start_time: '13:00',
      end_time: '15:30',
      duration_slots: 3,
    },
    course: {
      id: 1,
      code: 'RPL301',
      name: 'Verifikasi dan Validasi Perangkat Lunak',
      sks: 3,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    lecturer: { id: 1, nip: '198701012018011001', name: 'Dr. Andi Wijaya' },
    student_class: { id: 2, name: '5B', student_count: 34 },
    host_class: { id: 1, name: '5A', student_count: 35 },
    reviewer: null,
  },
  {
    id: 602,
    schedule_entry_id: 206,
    schedule_requirement_id: 3,
    change_type: 'temporary',
    status: 'pending',
    target_date: '2026-12-11',
    target_day_of_week: 5,
    target_day_name: 'Jumat',
    target_start_time: '09:30',
    target_end_time: '12:00',
    time_input_mode: 'slot',
    reason: 'Gabung kelas review presentasi proyek akhir.',
    notes: 'PJ kelas penghuni sudah menyetujui.',
    is_merge_request: true,
    merge_target_entry_id: 101,
    merge_target_change_id: null,
    host_pj_user_id: 2,
    host_pj_status: 'approved',
    host_pj_responded_at: '2026-11-30T11:00:00+07:00',
    host_pj_rejection_reason: null,
    effective_from: null,
    effective_until: null,
    rejection_reason: null,
    expires_at: '2026-12-03T17:00:00+07:00',
    midpoint_reminded_at: null,
    reviewed_at: null,
    created_at: '2026-11-30T09:00:00+07:00',
    is_from_archived_run: false,
    requester: {
      id: 6,
      name: 'Nadia Kusuma',
      email: 'pj.5c@friday.upi.edu',
      nim_nip: '2201088',
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    host_pj: { id: 2, name: 'Alya Rahmadani', nim_nip: '2201024' },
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
      },
      day_of_week: 3,
      day_name: 'Rabu',
      start_time: '09:30',
      end_time: '12:00',
      duration_slots: 3,
    },
    course: {
      id: 1,
      code: 'RPL301',
      name: 'Verifikasi dan Validasi Perangkat Lunak',
      sks: 3,
      study_program: { id: 1, code: 'RPL', name: 'Rekayasa Perangkat Lunak' },
    },
    lecturer: { id: 1, nip: '198701012018011001', name: 'Dr. Andi Wijaya' },
    student_class: { id: 3, name: '5C', student_count: 31 },
    host_class: { id: 1, name: '5A', student_count: 35 },
    reviewer: null,
  },
];

export const DEMO_APPROVAL_DEADLINE_STORAGE_KEY =
  'friday:approval_deadline_business_days';

function readDemoApprovalDeadlineDays(): number {
  try {
    const raw = window.localStorage.getItem(DEMO_APPROVAL_DEADLINE_STORAGE_KEY);
    if (raw) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 30) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage unavailability
  }
  return DEMO_ADMIN_DEADLINE_SETTING.approval_deadline_business_days;
}

function writeDemoApprovalDeadlineDays(days: number): void {
  try {
    window.localStorage.setItem(
      DEMO_APPROVAL_DEADLINE_STORAGE_KEY,
      String(days),
    );
  } catch {
    // Ignore storage unavailability
  }
}

export const DEMO_ADMIN_DEADLINE_SETTING: ScheduleChangeDeadlineSetting = {
  approval_deadline_business_days: 3,
  updated_at: '2026-11-29T09:00:00+07:00',
  updated_by: { id: 1, name: 'Admin Akademik' },
};

let demoAssignmentsState: PjAssignmentItem[] = [...DEMO_ADMIN_PJ_ASSIGNMENTS];
let demoChangesState: ScheduleChangeItem[] = [
  ...DEMO_ADMIN_SCHEDULE_CHANGES,
  ...DEMO_ADMIN_MERGE_REQUESTS,
];
let demoSettingState: ScheduleChangeDeadlineSetting = {
  ...DEMO_ADMIN_DEADLINE_SETTING,
};

export async function fetchAdminPjAssignments(
  status?: string,
): Promise<PjAssignmentItem[]> {
  if (!shouldUseBackendApi()) {
    return demoAssignmentsState.filter((item) =>
      status ? item.status === status : true,
    );
  }

  const search = new URLSearchParams();
  if (status) search.set('status', status);
  const qs = search.toString();

  const res = await apiRequest<{ data: PjAssignmentItem[] }>(
    `/api/v1/admin/pj-assignments${qs ? `?${qs}` : ''}`,
  );
  return res.data;
}

export async function reviewAdminPjAssignment(
  id: number,
  decision: 'approved' | 'rejected',
  rejectionReason?: string,
): Promise<PjAssignmentItem> {
  if (!shouldUseBackendApi()) {
    let updated: PjAssignmentItem | null = null;
    demoAssignmentsState = demoAssignmentsState.map((item) => {
      if (item.id === id) {
        updated = {
          ...item,
          status: decision,
          rejection_reason:
            decision === 'rejected' ? (rejectionReason ?? null) : null,
          reviewed_at: new Date().toISOString(),
          reviewer: { id: 1, name: 'Admin Akademik' },
        };
        return updated;
      }
      return item;
    });
    if (!updated) throw new Error('Klaim PJ tidak ditemukan.');
    return updated;
  }

  await ensureCsrfCookie();
  const res = await apiRequest<{ data: PjAssignmentItem }>(
    `/api/v1/admin/pj-assignments/${id}/review`,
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

export async function fetchAdminScheduleChanges(filters?: {
  status?: string;
  change_type?: string;
  is_merge_request?: boolean;
  sort?: AdminScheduleSortOrder;
}): Promise<ScheduleChangeItem[]> {
  const sort: AdminScheduleSortOrder = filters?.sort ?? 'newest';

  if (!shouldUseBackendApi()) {
    const filtered = demoChangesState.filter((item) => {
      if (filters?.status && item.status !== filters.status) return false;
      if (filters?.change_type && item.change_type !== filters.change_type) {
        return false;
      }
      if (
        filters?.is_merge_request !== undefined &&
        item.is_merge_request !== filters.is_merge_request
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const timeA = a.created_at ? Date.parse(a.created_at) : 0;
      const timeB = b.created_at ? Date.parse(b.created_at) : 0;
      if (sort === 'oldest') {
        return timeA !== timeB ? timeA - timeB : a.id - b.id;
      }

      const pendingA = a.status === 'pending' ? 0 : 1;
      const pendingB = b.status === 'pending' ? 0 : 1;
      if (pendingA !== pendingB) {
        return pendingA - pendingB;
      }
      if (pendingA === 0) {
        const expA = a.expires_at
          ? Date.parse(a.expires_at)
          : Number.MAX_SAFE_INTEGER;
        const expB = b.expires_at
          ? Date.parse(b.expires_at)
          : Number.MAX_SAFE_INTEGER;
        if (expA !== expB) return expA - expB;
      }
      return timeA !== timeB ? timeB - timeA : b.id - a.id;
    });
  }

  const search = new URLSearchParams();
  if (filters?.status) search.set('status', filters.status);
  if (filters?.change_type) search.set('change_type', filters.change_type);
  if (filters?.is_merge_request !== undefined) {
    search.set('is_merge_request', filters.is_merge_request ? '1' : '0');
  }
  if (filters?.sort) search.set('sort', filters.sort);
  const qs = search.toString();

  const res = await apiRequest<{ data: ScheduleChangeItem[] }>(
    `/api/v1/admin/schedule-changes${qs ? `?${qs}` : ''}`,
  );
  return res.data;
}

export async function reviewAdminScheduleChange(
  id: number,
  decision: 'approved' | 'rejected',
  rejectionReason?: string,
): Promise<ScheduleChangeItem> {
  if (!shouldUseBackendApi()) {
    let updated: ScheduleChangeItem | null = null;
    demoChangesState = demoChangesState.map((item) => {
      if (item.id === id) {
        updated = {
          ...item,
          status: decision,
          rejection_reason:
            decision === 'rejected' ? (rejectionReason ?? null) : null,
          reviewed_at: new Date().toISOString(),
          reviewer: { id: 1, name: 'Admin Akademik' },
        };
        return updated;
      }
      return item;
    });
    if (!updated) throw new Error('Pengajuan tidak ditemukan.');
    return updated;
  }

  await ensureCsrfCookie();
  const res = await apiRequest<{ data: ScheduleChangeItem }>(
    `/api/v1/admin/schedule-changes/${id}/review`,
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

export async function fetchScheduleChangeSettings(): Promise<ScheduleChangeDeadlineSetting> {
  if (!shouldUseBackendApi()) {
    demoSettingState = {
      ...demoSettingState,
      approval_deadline_business_days: readDemoApprovalDeadlineDays(),
    };
    return demoSettingState;
  }
  const res = await apiRequest<{ data: ScheduleChangeDeadlineSetting }>(
    '/api/v1/admin/settings/schedule-changes',
  );
  return res.data;
}

export async function updateScheduleChangeSettings(
  days: number,
): Promise<ScheduleChangeDeadlineSetting> {
  if (!shouldUseBackendApi()) {
    writeDemoApprovalDeadlineDays(days);
    demoSettingState = {
      approval_deadline_business_days: days,
      updated_at: new Date().toISOString(),
      updated_by: { id: 1, name: 'Admin Akademik' },
    };
    return demoSettingState;
  }

  await ensureCsrfCookie();
  const res = await apiRequest<{ data: ScheduleChangeDeadlineSetting }>(
    '/api/v1/admin/settings/schedule-changes',
    {
      method: 'PATCH',
      body: JSON.stringify({ approval_deadline_business_days: days }),
    },
  );
  return res.data;
}
