import {
  apiRequest,
  ensureCsrfCookie,
  shouldUseBackendApi,
} from '../../../shared/api/client';
import {
  formatIsoDateToDayOfWeek,
  getDayNameFromDate,
  getTodayIsoDate,
} from '../../../shared/campus-map';
import {
  getDemoRoomLoanSettingsStore,
  getDemoRoomLoansStore,
  pushDemoOrgNotification,
  setDemoRoomLoanSettingsStore,
  setDemoRoomLoansStore,
  type RoomLoanDocumentItem,
  type RoomLoanItem,
  type RoomLoanSettingsItem,
} from '../../organisasi';

export const ADMIN_ROOM_LOANS_QUERY_KEYS = {
  list: (filters?: { status?: string; search?: string }) =>
    [
      'admin',
      'room-loans',
      filters?.status ?? 'all',
      filters?.search ?? '',
    ] as const,
  detail: (id: number) => ['admin', 'room-loans', 'detail', id] as const,
  settings: ['admin', 'settings', 'room-loans'] as const,
  allPrefix: ['admin', 'room-loans'] as const,
};

export interface AdminVerifyInitialPayload {
  decision: 'approve' | 'needs_revision' | 'reject';
  surat_pengantar_file?: File | null;
  revision_note?: string;
  rejection_reason?: string;
}

export interface AdminVerifySikPayload {
  decision: 'approve' | 'needs_revision' | 'reject';
  final_file?: File | null;
  revision_note?: string;
  rejection_reason?: string;
}

let adminDemoFixturesSeeded = false;
let nextDemoDocumentId = 7100;

export function resetAdminDemoLoansFlagForTest(): void {
  adminDemoFixturesSeeded = false;
}

function futureIsoDate(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

function buildAdminDemoSeedLoans(): RoomLoanItem[] {
  const datePending = futureIsoDate(10);
  const dateVerifyingSik = futureIsoDate(7);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 503,
      approval_code: null,
      is_approval_valid: false,
      user_id: 3,
      room_id: 21,
      event_name: 'Seminar Nasional Teknologi Pendidikan',
      organization_name: 'BEM KM UPI Cibiru',
      pic_name: 'Nadia Kusuma',
      pic_phone: '081355667788',
      purpose: 'Seminar Nasional Teknologi Pendidikan',
      event_description:
        'Seminar terbuka untuk mahasiswa dan dosen dengan pembicara industri.',
      booking_date: datePending,
      day_of_week: formatIsoDateToDayOfWeek(datePending),
      day_name: getDayNameFromDate(datePending),
      start_time: '08:00',
      end_time: '12:00',
      time_input_mode: 'manual',
      start_at: `${datePending}T08:00:00Z`,
      end_at: `${datePending}T12:00:00Z`,
      attendee_count: 140,
      status: 'pending_verification',
      status_label: 'Menunggu Verifikasi',
      is_holding_slot: true,
      has_surat_pengantar: false,
      revision_stage: null,
      revision_note: null,
      rejection_reason: null,
      notes: 'Membutuhkan proyektor utama dan 2 mikrofon nirkabel.',
      verified_at: null,
      sik_submitted_at: null,
      sik_verified_at: null,
      sik_deadline_at: null,
      expires_at: new Date(Date.now() + 3 * 86400_000).toISOString(),
      reviewed_at: null,
      created_at: nowIso,
      room: {
        id: 21,
        building_id: 3,
        building_code: 'GD-C',
        building_name: 'Gedung C',
        code: 'C.01.001',
        short_code: 'Aula C1',
        name: 'Aula Gedung C',
        floor: 1,
        capacity: 200,
        room_type: 'aula',
      },
      user: {
        id: 4,
        name: 'BEM KM UPI Cibiru',
        email: 'org.bem@friday.upi.edu',
        nim_nip: 'ORG-BEM-UPI',
      },
      reviewer: null,
      verifier: null,
      sik_verifier: null,
      documents: [
        {
          id: 7007,
          room_loan_id: 503,
          document_type: 'spm',
          document_type_label: 'Surat Permohonan (SPM)',
          version: 1,
          is_current: true,
          original_filename: 'SPM-Semnas-BEM-2026.pdf',
          mime_type: 'application/pdf',
          size_bytes: 312400,
          download_url: '/api/v1/room-loan-documents/7007/download',
          uploaded_by: { id: 4, name: 'BEM KM UPI Cibiru' },
          created_at: nowIso,
        },
      ],
    },
    {
      id: 504,
      approval_code: null,
      is_approval_valid: false,
      user_id: 3,
      room_id: 14,
      event_name: 'Latihan Kepemimpinan Manajemen Mahasiswa',
      organization_name: 'Himpunan Mahasiswa RPL',
      pic_name: 'Damar Nugraha',
      pic_phone: '081233445599',
      purpose: 'Latihan Kepemimpinan Manajemen Mahasiswa',
      event_description:
        'Pelatihan kaderisasi pengurus himpunan angkatan baru.',
      booking_date: dateVerifyingSik,
      day_of_week: formatIsoDateToDayOfWeek(dateVerifyingSik),
      day_name: getDayNameFromDate(dateVerifyingSik),
      start_time: '13:00',
      end_time: '16:30',
      time_input_mode: 'manual',
      start_at: `${dateVerifyingSik}T13:00:00Z`,
      end_at: `${dateVerifyingSik}T16:30:00Z`,
      attendee_count: 50,
      status: 'verifying_sik',
      status_label: 'Verifikasi SIK',
      is_holding_slot: true,
      has_surat_pengantar: true,
      revision_stage: null,
      revision_note: null,
      rejection_reason: null,
      notes: 'SIK telah ditandatangani Wakil Direktur Bidang Kemahasiswaan.',
      verified_at: new Date(Date.now() - 2 * 86400_000).toISOString(),
      sik_submitted_at: new Date(Date.now() - 3600_000).toISOString(),
      sik_verified_at: null,
      sik_deadline_at: new Date(Date.now() + 5 * 86400_000).toISOString(),
      expires_at: new Date(Date.now() + 3 * 86400_000).toISOString(),
      reviewed_at: null,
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
      sik_verifier: null,
      documents: [
        {
          id: 7008,
          room_loan_id: 504,
          document_type: 'spm',
          document_type_label: 'Surat Permohonan (SPM)',
          version: 1,
          is_current: true,
          original_filename: 'SPM-LKMM-HIMARPL.pdf',
          mime_type: 'application/pdf',
          size_bytes: 215000,
          download_url: '/api/v1/room-loan-documents/7008/download',
          uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
          created_at: new Date(Date.now() - 3 * 86400_000).toISOString(),
        },
        {
          id: 7009,
          room_loan_id: 504,
          document_type: 'surat_pengantar',
          document_type_label: 'Surat Pengantar',
          version: 1,
          is_current: true,
          original_filename: 'Surat-Pengantar-504.pdf',
          mime_type: 'application/pdf',
          size_bytes: 164200,
          download_url: '/api/v1/room-loan-documents/7009/download',
          uploaded_by: { id: 1, name: 'Admin Sarpras' },
          created_at: new Date(Date.now() - 2 * 86400_000).toISOString(),
        },
        {
          id: 7010,
          room_loan_id: 504,
          document_type: 'sik',
          document_type_label: 'Surat Izin Kegiatan (SIK)',
          version: 1,
          is_current: true,
          original_filename: 'SIK-LKMM-Terverifikasi.pdf',
          mime_type: 'application/pdf',
          size_bytes: 492100,
          download_url: '/api/v1/room-loan-documents/7010/download',
          uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
          created_at: new Date(Date.now() - 3600_000).toISOString(),
        },
      ],
    },
  ];
}

function ensureAdminDemoLoansSeeded(): RoomLoanItem[] {
  const current = getDemoRoomLoansStore();
  if (!adminDemoFixturesSeeded) {
    adminDemoFixturesSeeded = true;
    const existingIds = new Set(current.map((loan) => loan.id));
    const missing = buildAdminDemoSeedLoans().filter(
      (fixture) => !existingIds.has(fixture.id),
    );
    if (missing.length > 0) {
      const merged = [...missing, ...current];
      setDemoRoomLoansStore(merged);
      return merged;
    }
  }
  return current;
}

function makeDemoUploadedDoc(
  loanId: number,
  documentType: 'surat_pengantar' | 'final',
  file: File,
  existingDocs: RoomLoanDocumentItem[],
): RoomLoanDocumentItem[] {
  const docId = ++nextDemoDocumentId;
  const maxVersion = existingDocs
    .filter((doc) => doc.document_type === documentType)
    .reduce((acc, doc) => Math.max(acc, doc.version), 0);

  const label =
    documentType === 'surat_pengantar' ? 'Surat Pengantar' : 'Dokumen Final';

  const updatedPrevious = existingDocs.map((doc) =>
    doc.document_type === documentType ? { ...doc, is_current: false } : doc,
  );

  const nextDoc: RoomLoanDocumentItem = {
    id: docId,
    room_loan_id: loanId,
    document_type: documentType,
    document_type_label: label,
    version: maxVersion + 1,
    is_current: true,
    original_filename: file.name,
    mime_type: file.type || 'application/pdf',
    size_bytes: file.size || 1024,
    download_url: `/api/v1/room-loan-documents/${docId}/download`,
    uploaded_by: { id: 1, name: 'Admin Sarpras' },
    created_at: new Date().toISOString(),
  };

  return [...updatedPrevious, nextDoc];
}

function generateDemoApprovalCode(
  loanId: number,
  existingLoans: RoomLoanItem[],
): string {
  const year = getTodayIsoDate().slice(0, 4);
  const paddedId = String(loanId).padStart(5, '0');
  const used = new Set(existingLoans.map((item) => item.approval_code));

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix = Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()
      .padEnd(4, 'X');
    const code = `ORG/RNG/${year}/${paddedId}-${suffix}`;
    if (!used.has(code)) {
      return code;
    }
  }

  return `ORG/RNG/${year}/${paddedId}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export async function fetchAdminRoomLoans(filters?: {
  status?: string;
  search?: string;
}): Promise<RoomLoanItem[]> {
  if (shouldUseBackendApi()) {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    const qs = params.toString();
    const res = await apiRequest<{ data: RoomLoanItem[] }>(
      `/api/v1/admin/room-loans${qs ? `?${qs}` : ''}`,
    );
    return res.data;
  }

  const loans = ensureAdminDemoLoansSeeded();
  const statusFilter = filters?.status;
  const searchTerm = filters?.search?.trim().toLowerCase() ?? '';

  return loans.filter((loan) => {
    if (statusFilter && loan.status !== statusFilter) {
      return false;
    }
    if (searchTerm) {
      const hay = [
        loan.event_name,
        loan.organization_name,
        loan.pic_name ?? '',
        loan.approval_code ?? '',
        loan.room?.code ?? '',
        loan.room?.name ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(searchTerm)) {
        return false;
      }
    }
    return true;
  });
}

export async function fetchAdminRoomLoanDetail(
  loanId: number,
): Promise<RoomLoanItem> {
  if (shouldUseBackendApi()) {
    const res = await apiRequest<{ data: RoomLoanItem }>(
      `/api/v1/admin/room-loans/${loanId}`,
    );
    return res.data;
  }

  const loans = ensureAdminDemoLoansSeeded();
  const found = loans.find((item) => item.id === loanId);
  if (!found) {
    throw new Error('Data pengajuan ruangan tidak ditemukan.');
  }
  return found;
}

export async function verifyInitialAdminRoomLoan(
  loanId: number,
  payload: AdminVerifyInitialPayload,
): Promise<RoomLoanItem> {
  if (shouldUseBackendApi()) {
    await ensureCsrfCookie();
    const formData = new FormData();
    formData.append('decision', payload.decision);
    if (payload.surat_pengantar_file) {
      formData.append('surat_pengantar_file', payload.surat_pengantar_file);
    }
    if (payload.revision_note) {
      formData.append('revision_note', payload.revision_note);
    }
    if (payload.rejection_reason) {
      formData.append('rejection_reason', payload.rejection_reason);
    }

    const res = await apiRequest<{ data: RoomLoanItem }>(
      `/api/v1/admin/room-loans/${loanId}/verify-initial`,
      {
        method: 'POST',
        body: formData,
      },
    );
    return res.data;
  }

  const loans = ensureAdminDemoLoansSeeded();
  const target = loans.find((item) => item.id === loanId);
  if (!target) {
    throw new Error('Pengajuan tidak ditemukan.');
  }
  if (target.status !== 'pending_verification') {
    throw new Error('Pengajuan tidak berada pada tahap verifikasi awal.');
  }

  if (payload.decision === 'approve' && !payload.surat_pengantar_file) {
    throw new Error('File Surat Pengantar wajib diunggah saat menyetujui.');
  }
  if (payload.decision === 'needs_revision' && !payload.revision_note?.trim()) {
    throw new Error('Catatan revisi wajib diisi.');
  }
  if (payload.decision === 'reject' && !payload.rejection_reason?.trim()) {
    throw new Error('Alasan penolakan wajib diisi.');
  }

  const settings = getDemoRoomLoanSettingsStore();
  const nowIso = new Date().toISOString();

  let updated: RoomLoanItem;
  if (payload.decision === 'approve') {
    const sikDeadlineIso = new Date(
      Date.now() + settings.sik_upload_deadline_business_days * 86400_000,
    ).toISOString();
    updated = {
      ...target,
      status: 'awaiting_sik',
      status_label: 'Menunggu SIK',
      is_holding_slot: true,
      has_surat_pengantar: true,
      revision_stage: null,
      revision_note: null,
      verified_at: nowIso,
      sik_deadline_at: sikDeadlineIso,
      expires_at: sikDeadlineIso,
      verifier: { id: 1, name: 'Admin Sarpras' },
      reviewer: { id: 1, name: 'Admin Sarpras' },
      reviewed_at: nowIso,
      documents: makeDemoUploadedDoc(
        target.id,
        'surat_pengantar',
        payload.surat_pengantar_file!,
        target.documents,
      ),
    };
    pushDemoOrgNotification(
      updated,
      `Verifikasi awal "${updated.event_name}" disetujui. Surat Pengantar siap diunduh; silakan unggah scan SIK.`,
    );
  } else if (payload.decision === 'needs_revision') {
    const revDeadlineIso = new Date(
      Date.now() + settings.revision_deadline_business_days * 86400_000,
    ).toISOString();
    updated = {
      ...target,
      status: 'needs_revision',
      status_label: 'Perlu Revisi',
      is_holding_slot: true,
      revision_stage: 'initial',
      revision_note: payload.revision_note!.trim(),
      expires_at: revDeadlineIso,
      reviewer: { id: 1, name: 'Admin Sarpras' },
      reviewed_at: nowIso,
    };
    pushDemoOrgNotification(
      updated,
      `Pengajuan "${updated.event_name}" perlu revisi awal: ${updated.revision_note}`,
    );
  } else {
    updated = {
      ...target,
      status: 'rejected',
      status_label: 'Ditolak',
      is_holding_slot: false,
      rejection_reason: payload.rejection_reason!.trim(),
      expires_at: null,
      reviewer: { id: 1, name: 'Admin Sarpras' },
      reviewed_at: nowIso,
    };
    pushDemoOrgNotification(
      updated,
      `Pengajuan "${updated.event_name}" ditolak pada verifikasi awal: ${updated.rejection_reason}`,
    );
  }

  setDemoRoomLoansStore(
    loans.map((item) => (item.id === loanId ? updated : item)),
  );
  return updated;
}

export async function verifySikAdminRoomLoan(
  loanId: number,
  payload: AdminVerifySikPayload,
): Promise<RoomLoanItem> {
  if (shouldUseBackendApi()) {
    await ensureCsrfCookie();
    const formData = new FormData();
    formData.append('decision', payload.decision);
    if (payload.final_file) {
      formData.append('final_file', payload.final_file);
    }
    if (payload.revision_note) {
      formData.append('revision_note', payload.revision_note);
    }
    if (payload.rejection_reason) {
      formData.append('rejection_reason', payload.rejection_reason);
    }

    const res = await apiRequest<{ data: RoomLoanItem }>(
      `/api/v1/admin/room-loans/${loanId}/verify-sik`,
      {
        method: 'POST',
        body: formData,
      },
    );
    return res.data;
  }

  const loans = ensureAdminDemoLoansSeeded();
  const target = loans.find((item) => item.id === loanId);
  if (!target) {
    throw new Error('Pengajuan tidak ditemukan.');
  }
  if (target.status !== 'verifying_sik') {
    throw new Error('Pengajuan tidak berada pada tahap verifikasi SIK.');
  }
  if (payload.decision === 'needs_revision' && !payload.revision_note?.trim()) {
    throw new Error('Catatan revisi SIK wajib diisi.');
  }
  if (payload.decision === 'reject' && !payload.rejection_reason?.trim()) {
    throw new Error('Alasan penolakan SIK wajib diisi.');
  }

  const settings = getDemoRoomLoanSettingsStore();
  const nowIso = new Date().toISOString();

  let updated: RoomLoanItem;
  if (payload.decision === 'approve') {
    const approvalCode = generateDemoApprovalCode(target.id, loans);
    updated = {
      ...target,
      status: 'approved',
      status_label: 'Disetujui',
      approval_code: approvalCode,
      is_approval_valid: true,
      is_holding_slot: true,
      revision_stage: null,
      revision_note: null,
      sik_verified_at: nowIso,
      expires_at: null,
      sik_verifier: { id: 1, name: 'Admin Sarpras' },
      reviewer: { id: 1, name: 'Admin Sarpras' },
      reviewed_at: nowIso,
      documents: payload.final_file
        ? makeDemoUploadedDoc(
            target.id,
            'final',
            payload.final_file,
            target.documents,
          )
        : target.documents,
    };
    pushDemoOrgNotification(
      updated,
      `SIK "${updated.event_name}" disetujui. Kode Bukti: ${approvalCode}.`,
    );
  } else if (payload.decision === 'needs_revision') {
    const revDeadlineIso = new Date(
      Date.now() + settings.revision_deadline_business_days * 86400_000,
    ).toISOString();
    updated = {
      ...target,
      status: 'needs_revision',
      status_label: 'Perlu Revisi',
      is_holding_slot: true,
      revision_stage: 'sik',
      revision_note: payload.revision_note!.trim(),
      expires_at: revDeadlineIso,
      reviewer: { id: 1, name: 'Admin Sarpras' },
      reviewed_at: nowIso,
    };
    pushDemoOrgNotification(
      updated,
      `SIK "${updated.event_name}" perlu revisi: ${updated.revision_note}`,
    );
  } else {
    updated = {
      ...target,
      status: 'rejected',
      status_label: 'Ditolak',
      is_holding_slot: false,
      rejection_reason: payload.rejection_reason!.trim(),
      expires_at: null,
      reviewer: { id: 1, name: 'Admin Sarpras' },
      reviewed_at: nowIso,
    };
    pushDemoOrgNotification(
      updated,
      `SIK "${updated.event_name}" ditolak: ${updated.rejection_reason}`,
    );
  }

  setDemoRoomLoansStore(
    loans.map((item) => (item.id === loanId ? updated : item)),
  );
  return updated;
}

export async function uploadAdminFinalDocument(
  loanId: number,
  finalFile: File,
): Promise<RoomLoanItem> {
  if (shouldUseBackendApi()) {
    await ensureCsrfCookie();
    const formData = new FormData();
    formData.append('final_file', finalFile);
    const res = await apiRequest<{ data: RoomLoanItem }>(
      `/api/v1/admin/room-loans/${loanId}/documents/final`,
      {
        method: 'POST',
        body: formData,
      },
    );
    return res.data;
  }

  const loans = ensureAdminDemoLoansSeeded();
  const target = loans.find((item) => item.id === loanId);
  if (!target) {
    throw new Error('Pengajuan tidak ditemukan.');
  }
  if (target.status !== 'approved' && target.status !== 'completed') {
    throw new Error(
      'Dokumen final hanya dapat diunggah untuk pengajuan berstatus Disetujui atau Selesai.',
    );
  }

  const updated: RoomLoanItem = {
    ...target,
    documents: makeDemoUploadedDoc(
      target.id,
      'final',
      finalFile,
      target.documents,
    ),
  };

  setDemoRoomLoansStore(
    loans.map((item) => (item.id === loanId ? updated : item)),
  );
  return updated;
}

export async function fetchAdminRoomLoanSettings(): Promise<RoomLoanSettingsItem> {
  if (shouldUseBackendApi()) {
    const res = await apiRequest<{ data: RoomLoanSettingsItem }>(
      '/api/v1/admin/settings/room-loans',
    );
    return res.data;
  }

  return getDemoRoomLoanSettingsStore();
}

export async function updateAdminRoomLoanSettings(payload: {
  admin_review_deadline_business_days: number;
  revision_deadline_business_days: number;
  sik_upload_deadline_business_days: number;
}): Promise<RoomLoanSettingsItem> {
  if (shouldUseBackendApi()) {
    await ensureCsrfCookie();
    const res = await apiRequest<{ data: RoomLoanSettingsItem }>(
      '/api/v1/admin/settings/room-loans',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  }

  const nextSettings: RoomLoanSettingsItem = {
    admin_review_deadline_business_days:
      payload.admin_review_deadline_business_days,
    revision_deadline_business_days: payload.revision_deadline_business_days,
    sik_upload_deadline_business_days:
      payload.sik_upload_deadline_business_days,
    updated_at: new Date().toISOString(),
    updated_by: { id: 1, name: 'Admin Sarpras' },
  };
  setDemoRoomLoanSettingsStore(nextSettings);
  return nextSettings;
}
