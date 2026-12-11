import {
  apiDownloadBlob,
  apiRequest,
  ensureCsrfCookie,
  shouldUseBackendApi,
} from '../../../shared/api/client';
import {
  STANDARD_DEMO_TIME_SLOTS,
  fetchSharedRoomAvailability,
  formatIsoDateToDayOfWeek,
  getDayNameFromDate,
  getTodayIsoDate,
  type RoomAvailabilityResponse,
  type RoomScheduleBlock,
  type RoomSummary,
} from '../../../shared/campus-map';
import type { AuthUser } from '../../auth';

export type RoomLoanStatus =
  | 'pending_verification'
  | 'needs_revision'
  | 'awaiting_sik'
  | 'verifying_sik'
  | 'approved'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'expired';

export type RoomLoanDocumentType =
  'spm' | 'surat_pengantar' | 'sik' | 'pendukung' | 'final';

export interface RoomLoanDocumentItem {
  id: number;
  room_loan_id: number;
  document_type: RoomLoanDocumentType;
  document_type_label: string;
  version: number;
  is_current: boolean;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  download_url: string;
  uploaded_by: { id: number; name: string } | null;
  created_at: string | null;
}

export interface RoomLoanUserSummary {
  id: number;
  name: string;
  email?: string;
  nim_nip?: string | null;
}

export interface RoomLoanItem {
  id: number;
  approval_code: string | null;
  is_approval_valid: boolean;
  user_id: number;
  room_id: number;
  event_name: string;
  organization_name: string;
  pic_name: string | null;
  pic_phone: string | null;
  purpose: string;
  event_description: string | null;
  booking_date: string;
  day_of_week: number | null;
  day_name: string | null;
  start_time: string | null;
  end_time: string | null;
  time_input_mode: 'slot' | 'manual';
  start_at: string | null;
  end_at: string | null;
  attendee_count: number;
  status: RoomLoanStatus;
  status_label: string;
  is_holding_slot: boolean;
  has_surat_pengantar: boolean;
  revision_stage: 'initial' | 'sik' | null;
  revision_note: string | null;
  rejection_reason: string | null;
  notes: string | null;
  verified_at: string | null;
  sik_submitted_at: string | null;
  sik_verified_at: string | null;
  sik_deadline_at: string | null;
  expires_at: string | null;
  reviewed_at: string | null;
  created_at: string | null;
  room: RoomSummary | null;
  user: RoomLoanUserSummary | null;
  reviewer: { id: number; name: string } | null;
  verifier: { id: number; name: string } | null;
  sik_verifier: { id: number; name: string } | null;
  documents: RoomLoanDocumentItem[];
  document_versions?: RoomLoanDocumentItem[];
}

export interface RoomLoanSettingsItem {
  admin_review_deadline_business_days: number;
  revision_deadline_business_days: number;
  sik_upload_deadline_business_days: number;
  updated_at: string | null;
  updated_by: { id: number; name: string } | null;
}

export interface OrgNotificationItem {
  id: string;
  data: {
    type?: string;
    room_loan_id?: number;
    status?: string;
    title?: string;
    approval_code?: string | null;
    [key: string]: unknown;
  };
  read_at: string | null;
  created_at: string;
}

export interface SubmitOrgRoomLoanPayload {
  room_id: number;
  room_ids?: number[];
  event_name: string;
  organization_name?: string;
  pic_name: string;
  pic_phone: string;
  event_description?: string;
  booking_date: string;
  time_input_mode: 'slot' | 'manual';
  time_slot_ids?: number[];
  start_time?: string;
  end_time?: string;
  attendee_count: number;
  notes?: string;
  spm_file: File;
  room_summary?: RoomSummary;
  room_summaries?: RoomSummary[];
}

export interface ReviseOrgRoomLoanPayload {
  event_name?: string;
  pic_name?: string;
  pic_phone?: string;
  event_description?: string;
  attendee_count?: number;
  notes?: string;
  spm_file?: File | null;
  sik_file?: File | null;
  supporting_files?: File[];
}

export interface SubmitSikPayload {
  sik_file: File;
  supporting_files?: File[];
}

export const ORGANISASI_QUERY_KEYS = {
  roomAvailability: (roomId: number | null, date: string) =>
    ['organisasi', 'room-availability', roomId, date] as const,
  myLoans: (status = 'all') => ['organisasi', 'room-loans', status] as const,
  myLoanDetail: (loanId: number | string) =>
    ['organisasi', 'room-loan-detail', String(loanId)] as const,
  notifications: ['organisasi', 'notifications'] as const,
};

export const DEMO_ORGANISASI_USER: AuthUser = {
  id: 3,
  name: 'Himpunan Mahasiswa RPL (Demo)',
  email: 'org.hima@friday.upi.edu',
  role: 'organisasi',
  nim_nip: 'ORG-HIMA-RPL',
  study_program_id: null,
  study_program: null,
  phone: '081234567890',
  is_active: true,
};

const INITIAL_DEMO_ROOM_LOANS: RoomLoanItem[] = [
  {
    id: 501,
    approval_code: null,
    is_approval_valid: false,
    user_id: 3,
    room_id: 22,
    event_name: 'Musyawarah Kerja Himpunan RPL',
    organization_name: 'Himpunan Mahasiswa RPL',
    pic_name: 'Alya Rahmadani',
    pic_phone: '081234567890',
    purpose: 'Musyawarah Kerja Himpunan RPL',
    event_description: 'Rapat kerja program divisi semester genap.',
    booking_date: getTodayIsoDate(),
    day_of_week: formatIsoDateToDayOfWeek(getTodayIsoDate()),
    day_name: getDayNameFromDate(getTodayIsoDate()),
    start_time: '13:00',
    end_time: '15:30',
    time_input_mode: 'slot',
    start_at: `${getTodayIsoDate()}T13:00:00Z`,
    end_at: `${getTodayIsoDate()}T15:30:00Z`,
    attendee_count: 55,
    status: 'awaiting_sik',
    status_label: 'Menunggu SIK',
    is_holding_slot: true,
    has_surat_pengantar: true,
    revision_stage: null,
    revision_note: null,
    rejection_reason: null,
    notes: 'Membutuhkan proyektor dan mikrofon.',
    verified_at: new Date().toISOString(),
    sik_submitted_at: null,
    sik_verified_at: null,
    sik_deadline_at: new Date(Date.now() + 5 * 86400_000).toISOString(),
    expires_at: new Date(Date.now() + 5 * 86400_000).toISOString(),
    reviewed_at: new Date().toISOString(),
    created_at: new Date(Date.now() - 86400_000).toISOString(),
    room: {
      id: 22,
      building_id: 3,
      building_code: 'GD-E',
      building_name: 'Gedung E',
      code: 'E.01.000',
      short_code: 'E1.000',
      name: 'Ruang Aula Pertemuan',
      floor: 1,
      capacity: 120,
      room_type: 'aula',
    },
    user: {
      id: 3,
      name: 'Himpunan Mahasiswa RPL',
      email: 'org.hima@friday.upi.edu',
      nim_nip: 'ORG-HIMA-RPL',
    },
    reviewer: { id: 1, name: 'Admin Sarpras' },
    verifier: { id: 1, name: 'Admin Sarpras' },
    sik_verifier: null,
    documents: [
      {
        id: 7001,
        room_loan_id: 501,
        document_type: 'spm',
        document_type_label: 'Surat Permohonan (SPM)',
        version: 1,
        is_current: true,
        original_filename: 'SPM-Muker-HIMARPL.pdf',
        mime_type: 'application/pdf',
        size_bytes: 245760,
        download_url: '/api/v1/room-loan-documents/7001/download',
        uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
        created_at: new Date(Date.now() - 86400_000).toISOString(),
      },
      {
        id: 7002,
        room_loan_id: 501,
        document_type: 'surat_pengantar',
        document_type_label: 'Surat Pengantar',
        version: 1,
        is_current: true,
        original_filename: 'Surat-Pengantar-Sarpras-501.pdf',
        mime_type: 'application/pdf',
        size_bytes: 184320,
        download_url: '/api/v1/room-loan-documents/7002/download',
        uploaded_by: { id: 1, name: 'Admin Sarpras' },
        created_at: new Date().toISOString(),
      },
    ],
  },
  {
    id: 502,
    approval_code: 'ORG/RNG/2026/00502-K8M2',
    is_approval_valid: true,
    user_id: 3,
    room_id: 14,
    event_name: 'Workshop UI/UX Kampus Cibiru',
    organization_name: 'Himpunan Mahasiswa RPL',
    pic_name: 'Rafi Pratama',
    pic_phone: '081299887766',
    purpose: 'Workshop UI/UX Kampus Cibiru',
    event_description: 'Pelatihan desain antarmuka untuk mahasiswa baru.',
    booking_date: getTodayIsoDate(),
    day_of_week: formatIsoDateToDayOfWeek(getTodayIsoDate()),
    day_name: getDayNameFromDate(getTodayIsoDate()),
    start_time: '09:00',
    end_time: '12:00',
    time_input_mode: 'manual',
    start_at: `${getTodayIsoDate()}T09:00:00Z`,
    end_at: `${getTodayIsoDate()}T12:00:00Z`,
    attendee_count: 35,
    status: 'approved',
    status_label: 'Disetujui',
    is_holding_slot: true,
    has_surat_pengantar: true,
    revision_stage: null,
    revision_note: null,
    rejection_reason: null,
    notes: null,
    verified_at: new Date(Date.now() - 2 * 86400_000).toISOString(),
    sik_submitted_at: new Date(Date.now() - 86400_000).toISOString(),
    sik_verified_at: new Date().toISOString(),
    sik_deadline_at: new Date(Date.now() + 4 * 86400_000).toISOString(),
    expires_at: null,
    reviewed_at: new Date().toISOString(),
    created_at: new Date(Date.now() - 3 * 86400_000).toISOString(),
    room: {
      id: 14,
      building_id: 2,
      building_code: 'GD-B',
      building_name: 'Gedung B',
      code: 'B.03.002',
      short_code: 'B3.002',
      name: 'Smartclass RPL',
      floor: 3,
      capacity: 60,
      room_type: 'kelas',
    },
    user: {
      id: 3,
      name: 'Himpunan Mahasiswa RPL',
      email: 'org.hima@friday.upi.edu',
      nim_nip: 'ORG-HIMA-RPL',
    },
    reviewer: { id: 1, name: 'Admin Sarpras' },
    verifier: { id: 1, name: 'Admin Sarpras' },
    sik_verifier: { id: 1, name: 'Admin Sarpras' },
    documents: [
      {
        id: 7003,
        room_loan_id: 502,
        document_type: 'spm',
        document_type_label: 'Surat Permohonan (SPM)',
        version: 1,
        is_current: true,
        original_filename: 'SPM-Workshop-UIUX.pdf',
        mime_type: 'application/pdf',
        size_bytes: 198400,
        download_url: '/api/v1/room-loan-documents/7003/download',
        uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
        created_at: new Date(Date.now() - 3 * 86400_000).toISOString(),
      },
      {
        id: 7004,
        room_loan_id: 502,
        document_type: 'surat_pengantar',
        document_type_label: 'Surat Pengantar',
        version: 1,
        is_current: true,
        original_filename: 'Surat-Pengantar-502.pdf',
        mime_type: 'application/pdf',
        size_bytes: 152400,
        download_url: '/api/v1/room-loan-documents/7004/download',
        uploaded_by: { id: 1, name: 'Admin Sarpras' },
        created_at: new Date(Date.now() - 2 * 86400_000).toISOString(),
      },
      {
        id: 7005,
        room_loan_id: 502,
        document_type: 'sik',
        document_type_label: 'Surat Izin Kegiatan (SIK)',
        version: 1,
        is_current: true,
        original_filename: 'SIK-Workshop-Signed.pdf',
        mime_type: 'application/pdf',
        size_bytes: 620100,
        download_url: '/api/v1/room-loan-documents/7005/download',
        uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
        created_at: new Date(Date.now() - 86400_000).toISOString(),
      },
      {
        id: 7006,
        room_loan_id: 502,
        document_type: 'final',
        document_type_label: 'Dokumen Final',
        version: 1,
        is_current: true,
        original_filename: 'Arsip-Final-502.pdf',
        mime_type: 'application/pdf',
        size_bytes: 340000,
        download_url: '/api/v1/room-loan-documents/7006/download',
        uploaded_by: { id: 1, name: 'Admin Sarpras' },
        created_at: new Date().toISOString(),
      },
    ],
  },
];

let demoRoomLoansStore: RoomLoanItem[] = INITIAL_DEMO_ROOM_LOANS.map(
  (item) => ({
    ...item,
    documents: [...item.documents],
  }),
);

let demoSettingsStore: RoomLoanSettingsItem = {
  admin_review_deadline_business_days: 3,
  revision_deadline_business_days: 3,
  sik_upload_deadline_business_days: 7,
  updated_at: null,
  updated_by: null,
};

let demoOrgNotificationsStore: OrgNotificationItem[] = [
  {
    id: 'org-notif-1',
    data: {
      type: 'room_loan_status',
      room_loan_id: 501,
      status: 'awaiting_sik',
      title:
        'Verifikasi awal "Musyawarah Kerja Himpunan RPL" disetujui. Surat pengantar siap diunduh; silakan unggah scan SIK.',
    },
    read_at: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'org-notif-2',
    data: {
      type: 'room_loan_status',
      room_loan_id: 502,
      status: 'approved',
      approval_code: 'ORG/RNG/2026/00502-K8M2',
      title:
        'Peminjaman B3.002 untuk "Workshop UI/UX Kampus Cibiru" DISETUJUI (Kode Bukti: ORG/RNG/2026/00502-K8M2).',
    },
    read_at: null,
    created_at: new Date(Date.now() - 3600_000).toISOString(),
  },
];

export function getDemoRoomLoansStore(): RoomLoanItem[] {
  return demoRoomLoansStore;
}

export function setDemoRoomLoansStore(items: RoomLoanItem[]): void {
  demoRoomLoansStore = items;
}

export function getDemoRoomLoanSettingsStore(): RoomLoanSettingsItem {
  return demoSettingsStore;
}

export function setDemoRoomLoanSettingsStore(
  settings: RoomLoanSettingsItem,
): void {
  demoSettingsStore = settings;
}

export function pushDemoOrgNotification(
  loan: RoomLoanItem,
  title: string,
): void {
  demoOrgNotificationsStore = [
    {
      id: `org-notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      data: {
        type: 'room_loan_status',
        room_loan_id: loan.id,
        status: loan.status,
        approval_code: loan.approval_code,
        title,
      },
      read_at: null,
      created_at: new Date().toISOString(),
    },
    ...demoOrgNotificationsStore,
  ];
}

export async function fetchOrgRoomAvailability(
  room: RoomSummary,
  date: string,
): Promise<RoomAvailabilityResponse> {
  if (shouldUseBackendApi()) {
    return fetchSharedRoomAvailability(room.id, { date });
  }

  const dayOfWeek = formatIsoDateToDayOfWeek(date);
  const timeSlots = STANDARD_DEMO_TIME_SLOTS.map((slot) => ({
    ...slot,
    id: dayOfWeek * 100 + slot.slot_order,
    day_of_week: dayOfWeek,
  }));

  const orgBlocks: RoomScheduleBlock[] = demoRoomLoansStore
    .filter(
      (loan) =>
        loan.room_id === room.id &&
        loan.booking_date === date &&
        loan.is_holding_slot &&
        loan.start_time &&
        loan.end_time,
    )
    .map((loan) => ({
      slot_type:
        loan.status === 'approved' ? 'organization' : 'organization_pending',
      status: loan.status,
      change_type: null,
      schedule_entry_id: null,
      schedule_change_id: null,
      schedule_requirement_id: null,
      room_loan_id: loan.id,
      start_time: loan.start_time ?? '08:00',
      end_time: loan.end_time ?? '10:00',
      start_time_full: `${loan.start_time ?? '08:00'}:00`,
      end_time_full: `${loan.end_time ?? '10:00'}:00`,
      target_date: loan.booking_date,
      origin_label: null,
      is_merge: false,
      course: null,
      lecturer: null,
      student_class: null,
      merged_classes: [],
      total_student_count: loan.attendee_count,
      organization_booking: {
        room_loan_id: loan.id,
        event_name: loan.event_name,
        organization_name: loan.organization_name,
        pic_name: loan.pic_name,
        attendee_count: loan.attendee_count,
        status: loan.status,
        status_label: loan.status_label,
      },
    }));

  const demoClassBlock: RoomScheduleBlock[] =
    dayOfWeek <= 5
      ? [
          {
            slot_type: 'permanent',
            status: 'approved',
            change_type: null,
            schedule_entry_id: 901,
            schedule_change_id: null,
            schedule_requirement_id: 901,
            start_time: '07:00',
            end_time: '08:40',
            start_time_full: '07:00:00',
            end_time_full: '08:40:00',
            target_date: null,
            origin_label: null,
            is_merge: false,
            course: {
              id: 901,
              code: 'RPL301',
              name: 'Rekayasa Kebutuhan Perangkat Lunak',
              sks: 2,
              study_program: {
                id: 1,
                code: 'RPL',
                name: 'Rekayasa Perangkat Lunak',
              },
            },
            lecturer: { id: 901, nip: '19880101', name: 'Dr. Andi Wijaya' },
            student_class: { id: 1, name: '5A', student_count: 35 },
            merged_classes: [],
            total_student_count: 35,
          },
        ]
      : [];

  return {
    room,
    mode: 'date',
    date,
    day_of_week: dayOfWeek,
    day_name: getDayNameFromDate(date) ?? 'Senin',
    academic_period: {
      id: 1,
      code: '2026-1',
      name: 'Ganjil 2026/2027',
      start_date: '2026-09-01',
      end_date: '2027-01-31',
    },
    schedule_run_id: 1,
    time_slots: timeSlots,
    blocks: [...demoClassBlock, ...orgBlocks],
  };
}

export async function fetchMyRoomLoans(
  status?: string,
): Promise<RoomLoanItem[]> {
  if (!shouldUseBackendApi()) {
    if (status && status !== 'all') {
      return demoRoomLoansStore.filter((item) => item.status === status);
    }
    return [...demoRoomLoansStore];
  }

  const query = status && status !== 'all' ? `?status=${status}` : '';
  const res = await apiRequest<{ data: RoomLoanItem[] }>(
    `/api/v1/organisasi/room-loans${query}`,
  );
  return res.data;
}

export async function fetchMyRoomLoanDetail(
  loanId: number | string,
): Promise<RoomLoanItem> {
  if (!shouldUseBackendApi()) {
    const found = demoRoomLoansStore.find((item) => item.id === Number(loanId));
    if (!found) {
      throw new Error('Pengajuan tidak ditemukan.');
    }
    return found;
  }

  const res = await apiRequest<{ data: RoomLoanItem }>(
    `/api/v1/organisasi/room-loans/${loanId}`,
  );
  return res.data;
}

export async function submitOrganizationRoomLoan(
  payload: SubmitOrgRoomLoanPayload,
): Promise<RoomLoanItem[]> {
  const targetRoomIds =
    payload.room_ids && payload.room_ids.length > 0
      ? payload.room_ids
      : [payload.room_id];

  if (!shouldUseBackendApi()) {
    const summaries =
      payload.room_summaries && payload.room_summaries.length > 0
        ? payload.room_summaries
        : targetRoomIds.map((id) =>
            payload.room_summary && payload.room_summary.id === id
              ? payload.room_summary
              : payload.room_summary ?? null,
          );

    const startTime = payload.start_time ?? '09:30';
    const endTime = payload.end_time ?? '11:10';
    let maxId = Math.max(500, ...demoRoomLoansStore.map((item) => item.id));
    const createdItems: RoomLoanItem[] = [];

    for (let i = 0; i < targetRoomIds.length; i++) {
      maxId += 1;
      const roomId = targetRoomIds[i];
      const summary = summaries[i] ?? null;
      const docId = Date.now() + i;
      const spmDoc: RoomLoanDocumentItem = {
        id: docId,
        room_loan_id: maxId,
        document_type: 'spm',
        document_type_label: 'Surat Permohonan (SPM)',
        version: 1,
        is_current: true,
        original_filename: payload.spm_file.name,
        mime_type: payload.spm_file.type || 'application/pdf',
        size_bytes: payload.spm_file.size,
        download_url: `/api/v1/room-loan-documents/${docId}/download`,
        uploaded_by: { id: 3, name: DEMO_ORGANISASI_USER.name },
        created_at: new Date().toISOString(),
      };

      const created: RoomLoanItem = {
        id: maxId,
        approval_code: null,
        is_approval_valid: false,
        user_id: DEMO_ORGANISASI_USER.id,
        room_id: roomId,
        event_name: payload.event_name,
        organization_name:
          payload.organization_name || DEMO_ORGANISASI_USER.name,
        pic_name: payload.pic_name,
        pic_phone: payload.pic_phone,
        purpose: payload.event_name,
        event_description: payload.event_description ?? null,
        booking_date: payload.booking_date,
        day_of_week: formatIsoDateToDayOfWeek(payload.booking_date),
        day_name: getDayNameFromDate(payload.booking_date),
        start_time: startTime,
        end_time: endTime,
        time_input_mode: payload.time_input_mode,
        start_at: `${payload.booking_date}T${startTime}:00Z`,
        end_at: `${payload.booking_date}T${endTime}:00Z`,
        attendee_count: payload.attendee_count,
        status: 'pending_verification',
        status_label: 'Menunggu Verifikasi',
        is_holding_slot: true,
        has_surat_pengantar: false,
        revision_stage: null,
        revision_note: null,
        rejection_reason: null,
        notes: payload.notes ?? null,
        verified_at: null,
        sik_submitted_at: null,
        sik_verified_at: null,
        sik_deadline_at: null,
        expires_at: new Date(Date.now() + 3 * 86400_000).toISOString(),
        reviewed_at: null,
        created_at: new Date().toISOString(),
        room: summary,
        user: {
          id: DEMO_ORGANISASI_USER.id,
          name: DEMO_ORGANISASI_USER.name,
          email: DEMO_ORGANISASI_USER.email,
        },
        reviewer: null,
        verifier: null,
        sik_verifier: null,
        documents: [spmDoc],
      };

      demoRoomLoansStore = [created, ...demoRoomLoansStore];
      pushDemoOrgNotification(
        created,
        `Pengajuan "${created.event_name}" berhasil dikirim dan menunggu verifikasi admin.`,
      );
      createdItems.push(created);
    }

    return createdItems;
  }

  await ensureCsrfCookie();
  const fd = new FormData();
  if (targetRoomIds.length > 1) {
    for (const id of targetRoomIds) {
      fd.append('room_ids[]', String(id));
    }
  } else {
    fd.append('room_id', String(targetRoomIds[0]));
  }
  fd.append('event_name', payload.event_name);
  if (payload.organization_name) {
    fd.append('organization_name', payload.organization_name);
  }
  fd.append('pic_name', payload.pic_name);
  fd.append('pic_phone', payload.pic_phone);
  if (payload.event_description) {
    fd.append('event_description', payload.event_description);
  }
  fd.append('booking_date', payload.booking_date);
  fd.append('time_input_mode', payload.time_input_mode);
  if (payload.time_slot_ids && payload.time_slot_ids.length > 0) {
    for (const id of payload.time_slot_ids) {
      fd.append('time_slot_ids[]', String(id));
    }
  } else {
    if (payload.start_time) fd.append('start_time', payload.start_time);
    if (payload.end_time) fd.append('end_time', payload.end_time);
  }
  fd.append('attendee_count', String(payload.attendee_count));
  if (payload.notes) {
    fd.append('notes', payload.notes);
  }
  fd.append('spm_file', payload.spm_file);

  const res = await apiRequest<{ data: RoomLoanItem | RoomLoanItem[] }>(
    '/api/v1/organisasi/room-loans',
    {
      method: 'POST',
      body: fd,
    },
  );
  return Array.isArray(res.data) ? res.data : [res.data];
}

export async function reviseOrganizationRoomLoan(
  loanId: number,
  payload: ReviseOrgRoomLoanPayload,
): Promise<RoomLoanItem> {
  if (!shouldUseBackendApi()) {
    demoRoomLoansStore = demoRoomLoansStore.map((item) => {
      if (item.id !== loanId) return item;
      const isSik = item.revision_stage === 'sik';
      const nextStatus: RoomLoanStatus = isSik
        ? 'verifying_sik'
        : 'pending_verification';
      const updated: RoomLoanItem = {
        ...item,
        event_name: payload.event_name ?? item.event_name,
        pic_name: payload.pic_name ?? item.pic_name,
        pic_phone: payload.pic_phone ?? item.pic_phone,
        attendee_count: payload.attendee_count ?? item.attendee_count,
        status: nextStatus,
        status_label: isSik ? 'Verifikasi SIK' : 'Menunggu Verifikasi',
        revision_stage: null,
        revision_note: null,
      };
      pushDemoOrgNotification(
        updated,
        `Revisi untuk "${updated.event_name}" berhasil dikirim ulang.`,
      );
      return updated;
    });
    return fetchMyRoomLoanDetail(loanId);
  }

  await ensureCsrfCookie();
  const fd = new FormData();
  if (payload.event_name) fd.append('event_name', payload.event_name);
  if (payload.pic_name) fd.append('pic_name', payload.pic_name);
  if (payload.pic_phone) fd.append('pic_phone', payload.pic_phone);
  if (payload.event_description !== undefined) {
    fd.append('event_description', payload.event_description);
  }
  if (payload.attendee_count !== undefined) {
    fd.append('attendee_count', String(payload.attendee_count));
  }
  if (payload.notes !== undefined) {
    fd.append('notes', payload.notes);
  }
  if (payload.spm_file) {
    fd.append('spm_file', payload.spm_file);
  }
  if (payload.sik_file) {
    fd.append('sik_file', payload.sik_file);
  }
  if (payload.supporting_files && payload.supporting_files.length > 0) {
    for (const file of payload.supporting_files) {
      fd.append('supporting_files[]', file);
    }
  }

  const res = await apiRequest<{ data: RoomLoanItem }>(
    `/api/v1/organisasi/room-loans/${loanId}/revise`,
    {
      method: 'POST',
      body: fd,
    },
  );
  return res.data;
}

export async function submitOrganizationSik(
  loanId: number,
  payload: SubmitSikPayload,
): Promise<RoomLoanItem> {
  if (!shouldUseBackendApi()) {
    demoRoomLoansStore = demoRoomLoansStore.map((item) => {
      if (item.id !== loanId) return item;
      const sikDoc: RoomLoanDocumentItem = {
        id: Date.now(),
        room_loan_id: loanId,
        document_type: 'sik',
        document_type_label: 'Surat Izin Kegiatan (SIK)',
        version: 1,
        is_current: true,
        original_filename: payload.sik_file.name,
        mime_type: payload.sik_file.type || 'application/pdf',
        size_bytes: payload.sik_file.size,
        download_url: `/api/v1/room-loan-documents/${Date.now()}/download`,
        uploaded_by: { id: 3, name: DEMO_ORGANISASI_USER.name },
        created_at: new Date().toISOString(),
      };
      const updated: RoomLoanItem = {
        ...item,
        status: 'verifying_sik',
        status_label: 'Verifikasi SIK',
        sik_submitted_at: new Date().toISOString(),
        documents: [
          ...item.documents.filter((d) => d.document_type !== 'sik'),
          sikDoc,
        ],
      };
      pushDemoOrgNotification(
        updated,
        `Scan SIK "${updated.event_name}" berhasil diunggah dan menunggu verifikasi admin.`,
      );
      return updated;
    });
    return fetchMyRoomLoanDetail(loanId);
  }

  await ensureCsrfCookie();
  const fd = new FormData();
  fd.append('sik_file', payload.sik_file);
  if (payload.supporting_files && payload.supporting_files.length > 0) {
    for (const file of payload.supporting_files) {
      fd.append('supporting_files[]', file);
    }
  }

  const res = await apiRequest<{ data: RoomLoanItem }>(
    `/api/v1/organisasi/room-loans/${loanId}/sik`,
    {
      method: 'POST',
      body: fd,
    },
  );
  return res.data;
}

export async function cancelOrganizationRoomLoan(
  loanId: number,
): Promise<RoomLoanItem> {
  if (!shouldUseBackendApi()) {
    demoRoomLoansStore = demoRoomLoansStore.map((item) => {
      if (item.id !== loanId) return item;
      const updated: RoomLoanItem = {
        ...item,
        status: 'cancelled',
        status_label: 'Dibatalkan',
        is_holding_slot: false,
        expires_at: null,
      };
      pushDemoOrgNotification(
        updated,
        `Pengajuan "${updated.event_name}" telah dibatalkan.`,
      );
      return updated;
    });
    return fetchMyRoomLoanDetail(loanId);
  }

  await ensureCsrfCookie();
  const res = await apiRequest<{ data: RoomLoanItem }>(
    `/api/v1/organisasi/room-loans/${loanId}/cancel`,
    { method: 'POST' },
  );
  return res.data;
}

export async function openRoomLoanDocument(
  doc: RoomLoanDocumentItem,
  inline = false,
): Promise<void> {
  if (!shouldUseBackendApi()) {
    const sampleContent = `%PDF-1.4\n% Demo document: ${doc.original_filename}\n`;
    const blob = new Blob([sampleContent], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    if (inline) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.original_filename;
      link.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }

  const separator = doc.download_url.includes('?') ? '&' : '?';
  const path = inline
    ? `${doc.download_url}${separator}inline=1`
    : doc.download_url;
  const { blob, filename } = await apiDownloadBlob(path);
  const url = URL.createObjectURL(blob);
  if (inline) {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || doc.original_filename;
    link.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 15_000);
}

export async function fetchOrgNotifications(): Promise<OrgNotificationItem[]> {
  if (!shouldUseBackendApi()) {
    return [...demoOrgNotificationsStore];
  }
  const res = await apiRequest<{ data: OrgNotificationItem[] }>(
    '/api/v1/notifications',
  );
  return res.data;
}

export async function markOrgNotificationRead(id: string): Promise<void> {
  if (!shouldUseBackendApi()) {
    demoOrgNotificationsStore = demoOrgNotificationsStore.map((item) =>
      item.id === id ? { ...item, read_at: new Date().toISOString() } : item,
    );
    return;
  }
  await ensureCsrfCookie();
  await apiRequest<void>(`/api/v1/notifications/${id}/read`, {
    method: 'POST',
  });
}

export async function markAllOrgNotificationsRead(): Promise<void> {
  if (!shouldUseBackendApi()) {
    const nowIso = new Date().toISOString();
    demoOrgNotificationsStore = demoOrgNotificationsStore.map((item) => ({
      ...item,
      read_at: item.read_at ?? nowIso,
    }));
    return;
  }
  await ensureCsrfCookie();
  await apiRequest<void>('/api/v1/notifications/read-all', {
    method: 'POST',
  });
}
