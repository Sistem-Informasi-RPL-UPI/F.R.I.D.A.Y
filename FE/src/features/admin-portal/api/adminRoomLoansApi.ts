import {
  apiRequest,
  ensureCsrfCookie,
  shouldUseBackendApi,
} from '../../../shared/api/client';
import {
  formatIsoDateToDayOfWeek,
  getIndonesianDayNameFromDate,
} from '../../../shared/campus-map';
import {
  getDemoRoomLoansStore,
  pushDemoOrgNotification,
  setDemoRoomLoansStore,
  type RoomLoanItem,
} from '../../organisasi';

export const ADMIN_ROOM_LOANS_QUERY_KEYS = {
  list: (filters?: {
    status?: string;
    archived_only?: boolean;
    search?: string;
  }) =>
    [
      'admin',
      'room-loans',
      filters?.status ?? 'all',
      filters?.archived_only ? 'archived' : 'all',
      filters?.search ?? '',
    ] as const,
  detail: (id: number) => ['admin', 'room-loans', 'detail', id] as const,
  allPrefix: ['admin', 'room-loans'] as const,
};

export interface AdminVerifyArchivePayload {
  decision: 'approve' | 'needs_revision';
  revision_note?: string;
}

let adminDemoFixturesSeeded = false;

export function resetAdminDemoLoansFlagForTest(): void {
  adminDemoFixturesSeeded = false;
}

function futureIsoDate(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

function buildAdminDemoSeedLoans(): RoomLoanItem[] {
  const datePendingArchive = futureIsoDate(7);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 504,
      user_id: 3,
      room_id: 14,
      event_name: 'Latihan Kepemimpinan Manajemen Mahasiswa',
      organization_name: 'Himpunan Mahasiswa RPL',
      pic_name: 'Damar Nugraha',
      pic_phone: '081233445599',
      purpose: 'Latihan Kepemimpinan Manajemen Mahasiswa',
      event_description:
        'Pelatihan kaderisasi pengurus himpunan dengan dokumen final lengkap bertanda tangan basah dan cap Akademik.',
      booking_date: datePendingArchive,
      day_of_week: formatIsoDateToDayOfWeek(datePendingArchive),
      day_name: getIndonesianDayNameFromDate(datePendingArchive),
      start_time: '13:00',
      end_time: '16:30',
      time_input_mode: 'manual',
      start_at: `${datePendingArchive}T13:00:00Z`,
      end_at: `${datePendingArchive}T16:30:00Z`,
      attendee_count: 50,
      status: 'pending_archive_verification',
      status_label: 'Menunggu Verifikasi Arsip',
      execution_status: 'upcoming',
      is_holding_slot: true,
      is_blocking_slot: true,
      has_items: true,
      all_items_returned: false,
      revision_note: null,
      rejection_reason: null,
      notes:
        'Dokumen final sudah dilengkapi tanda tangan Kemahasiswaan, Wadir, Sapras, SIK, dan cap Akademik.',
      final_document_submitted_at: new Date(
        Date.now() - 3600_000,
      ).toISOString(),
      archived_at: null,
      items_returned_at: null,
      expires_at: null,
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
      items: [
        {
          id: 8101,
          item_id: 101,
          item_code: 'PRJ-01',
          item_name: 'Proyektor Epson LCD',
          item_category: 'Elektronik',
          quantity: 1,
          is_returned_checked: false,
          returned_checked_at: null,
          returned_checked_by: null,
          return_condition_note: null,
          status: 'reserved',
        },
      ],
      user: {
        id: 3,
        name: 'Himpunan Mahasiswa RPL',
        email: 'org.hima@friday.upi.edu',
        nim_nip: 'ORG-HIMA-RPL',
      },
      reviewer: null,
      archived_by: null,
      documents: [
        {
          id: 7010,
          room_loan_id: 504,
          document_type: 'final',
          document_type_label: 'Dokumen Final',
          version: 1,
          is_current: true,
          original_filename: 'Dokumen-Final-LKMM-TTD-Cap.pdf',
          mime_type: 'application/pdf',
          size_bytes: 492100,
          download_url: '/api/v1/room-loan-documents/7010/download',
          uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
          created_at: nowIso,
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

export async function fetchAdminRoomLoans(filters?: {
  status?: string;
  archived_only?: boolean;
  search?: string;
}): Promise<RoomLoanItem[]> {
  if (shouldUseBackendApi()) {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.archived_only) params.set('archived_only', '1');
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
    if (filters?.archived_only && loan.status !== 'completed') {
      return false;
    }
    if (statusFilter && loan.status !== statusFilter) {
      return false;
    }
    if (searchTerm) {
      const hay = [
        loan.event_name,
        loan.organization_name,
        loan.pic_name ?? '',
        loan.room?.code ?? '',
        loan.room?.name ?? '',
        ...loan.items.map((i) => i.item_name ?? ''),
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
    throw new Error('Data pengajuan peminjaman tidak ditemukan.');
  }
  return found;
}

export async function verifyArchiveRoomLoan(
  loanId: number,
  payload: AdminVerifyArchivePayload,
): Promise<RoomLoanItem> {
  if (shouldUseBackendApi()) {
    await ensureCsrfCookie();
    const res = await apiRequest<{ data: RoomLoanItem }>(
      `/api/v1/admin/room-loans/${loanId}/verify-archive`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  }

  const loans = ensureAdminDemoLoansSeeded();
  const target = loans.find((item) => item.id === loanId);
  if (!target) {
    throw new Error('Pengajuan tidak ditemukan.');
  }
  if (target.status !== 'pending_archive_verification') {
    throw new Error('Pengajuan tidak berada pada tahap verifikasi Arsip.');
  }
  if (payload.decision === 'needs_revision' && !payload.revision_note?.trim()) {
    throw new Error('Catatan revisi wajib diisi.');
  }

  const nowIso = new Date().toISOString();
  let updated: RoomLoanItem;

  if (payload.decision === 'approve') {
    const hasUnreturnedItems = target.items.some((i) => !i.is_returned_checked);
    const nextStatus = hasUnreturnedItems
      ? 'awaiting_item_return'
      : 'completed';
    updated = {
      ...target,
      status: nextStatus,
      status_label: hasUnreturnedItems
        ? 'Menunggu Pengembalian Barang'
        : 'Selesai',
      archived_at: nowIso,
      archived_by: { id: 5, name: 'Bagian Arsip' },
      reviewer: { id: 5, name: 'Bagian Arsip' },
      reviewed_at: nowIso,
      revision_note: null,
      expires_at: null,
      items_returned_at:
        target.items.length > 0 && !hasUnreturnedItems
          ? nowIso
          : target.items_returned_at,
    };
    pushDemoOrgNotification(
      updated,
      hasUnreturnedItems
        ? `Dokumen final "${updated.event_name}" valid. Ceklis pengembalian barang setelah kegiatan selesai.`
        : `Dokumen final "${updated.event_name}" diverifikasi Arsip dan masuk arsip digital.`,
    );
  } else {
    updated = {
      ...target,
      status: 'needs_revision',
      status_label: 'Perlu Revisi',
      revision_note: payload.revision_note!.trim(),
      expires_at: target.start_at,
      reviewer: { id: 5, name: 'Bagian Arsip' },
      reviewed_at: nowIso,
    };
    pushDemoOrgNotification(
      updated,
      `Dokumen final "${updated.event_name}" memerlukan revisi: ${updated.revision_note}`,
    );
  }

  setDemoRoomLoansStore(
    loans.map((item) => (item.id === loanId ? updated : item)),
  );
  return updated;
}
