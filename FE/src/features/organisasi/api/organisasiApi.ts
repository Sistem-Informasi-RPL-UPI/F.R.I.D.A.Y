import {
  ApiError,
  apiDownloadBlob,
  apiRequest,
  ensureCsrfCookie,
  shouldUseBackendApi,
} from '../../../shared/api/client';
import {
  STANDARD_DEMO_TIME_SLOTS,
  fetchSharedRoomAvailability,
  formatIsoDateToDayOfWeek,
  getIndonesianDayNameFromDate,
  type RoomAvailabilityResponse,
  type RoomScheduleBlock,
  type RoomSummary,
} from '../../../shared/campus-map';
import {
  INITIAL_LOAN_ITEMS,
  STORAGE_KEY,
  loadLoanState,
  saveLoanState,
} from '@/shared/item-loans/demoData';
import type { AuthUser } from '../../auth';
import { requestFileDownload } from '../../../shared/lib/fileDownload';
import { resolveOrgProfileIdentity } from '../utils/orgProfileIdentity';

export type RoomLoanStatus =
  | 'awaiting_final_document'
  | 'pending_archive_verification'
  | 'needs_revision'
  | 'awaiting_item_return'
  | 'completed'
  | 'cancelled'
  | 'expired';

export type RoomLoanDocumentType = 'final' | 'pendukung';

export type ExecutionStatus = 'upcoming' | 'ongoing' | 'finished';

export interface RoomLoanDocumentItem {
  id: number;
  room_loan_id: number;
  document_type: RoomLoanDocumentType | string;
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

export const MAX_ORG_BOOKING_DATES = 30;

export interface RoomLoanItemEntry {
  id: number;
  item_id: number;
  item_code: string | null;
  item_name: string | null;
  item_category: string | null;
  quantity: number;
  booking_date?: string | null;
  return_available?: boolean;
  is_returned_checked: boolean;
  returned_checked_at: string | null;
  returned_checked_by: { id: number; name: string } | null;
  return_condition_note: string | null;
  status: string;
}

export interface ItemAvailabilityEntry {
  id: number;
  code: string;
  name: string;
  category: string;
  description: string | null;
  condition: string;
  total_stock: number;
  reserved_quantity: number;
  available_quantity: number;
  max_per_loan?: number | null;
}

export interface RoomLoanItem {
  id: number;
  user_id: number;
  room_id: number | null;
  event_name: string;
  organization_name: string;
  pic_name: string | null;
  pic_phone: string | null;
  purpose: string;
  event_description: string | null;
  booking_date: string;
  booking_dates?: string[];
  day_of_week: number | null;
  day_name: string | null;
  start_time: string | null;
  end_time: string | null;
  time_input_mode: 'slot' | 'manual';
  start_at: string | null;
  end_at: string | null;
  attendee_count: number | null;
  status: RoomLoanStatus;
  status_label: string;
  execution_status: ExecutionStatus;
  is_holding_slot: boolean;
  is_blocking_slot?: boolean;
  has_items: boolean;
  all_items_returned: boolean;
  revision_note: string | null;
  rejection_reason: string | null;
  notes: string | null;
  final_document_submitted_at: string | null;
  archived_at: string | null;
  items_returned_at: string | null;
  expires_at: string | null;
  reviewed_at: string | null;
  created_at: string | null;
  room: RoomSummary | null;
  items: RoomLoanItemEntry[];
  user: RoomLoanUserSummary | null;
  reviewer: { id: number; name: string } | null;
  archived_by: { id: number; name: string } | null;
  documents: RoomLoanDocumentItem[];
  document_versions?: RoomLoanDocumentItem[];
}

export interface OrgNotificationItem {
  id: string;
  data: {
    type?: string;
    room_loan_id?: number;
    status?: string;
    title?: string;
    [key: string]: unknown;
  };
  read_at: string | null;
  created_at: string;
}

export interface SubmitOrgRoomLoanItemInput {
  item_id: number;
  quantity: number;
  item_code?: string;
  item_name?: string;
  item_category?: string;
}

export interface DateSchedulePayload {
  booking_date: string;
  start_time: string;
  end_time: string;
}

export interface SubmitOrgRoomLoanPayload {
  room_id?: number | null;
  room_ids?: number[];
  event_name: string;
  organization_name?: string;
  pic_name?: string;
  pic_phone?: string;
  event_description?: string;
  booking_date: string;
  booking_dates?: string[];
  date_schedules?: DateSchedulePayload[];
  time_input_mode: 'slot' | 'manual';
  time_slot_ids?: number[];
  start_time?: string;
  end_time?: string;
  attendee_count?: number | null;
  notes?: string;
  items?: SubmitOrgRoomLoanItemInput[];
  room_summary?: RoomSummary | null;
  room_summaries?: RoomSummary[];
}

export interface ConfirmItemsReturnEntryPayload {
  item_loan_id: number;
  is_returned_checked: boolean;
  return_condition_note?: string | null;
}

export const ORGANISASI_QUERY_KEYS = {
  calendar: (month: string) => ['organisasi', 'calendar', month] as const,
  roomAvailability: (roomId: number | null, date: string) =>
    ['organisasi', 'room-availability', roomId, date] as const,
  itemAvailability: (date: string, start: string, end: string) =>
    ['organisasi', 'item-availability', date, start, end] as const,
  myLoans: (status = 'all') => ['organisasi', 'room-loans', status] as const,
  myLoanDetail: (loanId: number | string) =>
    ['organisasi', 'room-loan-detail', String(loanId)] as const,
  notifications: ['organisasi', 'notifications'] as const,
};

export const DEMO_ORGANISASI_USER: AuthUser = {
  id: 3,
  name: 'Alya Rahmadani',
  email: 'org.hima@friday.upi.edu',
  role: 'organisasi',
  nim_nip: 'ORG-HIMA-RPL',
  study_program_id: null,
  study_program: null,
  phone: '081234567890',
  is_active: true,
  profile_completed_at: '2026-01-01T00:00:00.000Z',
  organization: {
    id: 10,
    code: 'HIMARPL',
    name: 'Himpunan Mahasiswa RPL',
    faculty: 'Kampus Cibiru',
    logo_url: null,
    contact_email: 'org.hima@friday.upi.edu',
    contact_phone: '081234567890',
  },
};

export const DEMO_ITEMS_CATALOG: ReadonlyArray<{
  id: number;
  code: string;
  name: string;
  category: string;
  description: string;
  condition: string;
  total_stock: number;
}> = [
  {
    id: 101,
    code: 'PRJ-01',
    name: 'Proyektor Epson LCD',
    category: 'Elektronik',
    description: 'Proyektor portabel HDMI/VGA lengkap dengan kabel.',
    condition: 'baik',
    total_stock: 4,
  },
  {
    id: 102,
    code: 'MIC-01',
    name: 'Mikrofon Wireless Set',
    category: 'Audio',
    description: 'Sepasang mikrofon nirkabel untuk kegiatan aula/kelas.',
    condition: 'baik',
    total_stock: 6,
  },
  {
    id: 103,
    code: 'SND-01',
    name: 'Speaker Portable',
    category: 'Audio',
    description: 'Speaker aktif portabel dengan tripod.',
    condition: 'baik',
    total_stock: 3,
  },
  {
    id: 104,
    code: 'KRS-01',
    name: 'Kursi Lipat Tambahan',
    category: 'Furnitur',
    description: 'Kursi lipat besi untuk tambahan peserta acara.',
    condition: 'baik',
    total_stock: 40,
  },
  {
    id: 105,
    code: 'TND-01',
    name: 'Tenda Stand Kegiatan',
    category: 'Logistik',
    description: 'Tenda kerucut 3x3m untuk bazar/stand Ormawa.',
    condition: 'baik',
    total_stock: 4,
  },
  {
    id: 106,
    code: 'AV-TRM-012',
    name: 'Terminal Listrik',
    category: 'Kelistrikan',
    description: 'Terminal listrik 4 lubang untuk perlengkapan kegiatan.',
    condition: 'baik',
    total_stock: 6,
  },
  {
    id: 107,
    code: 'INV-HDMI-01',
    name: 'Kabel HDMI',
    category: 'Aksesoris',
    description:
      'Kabel HDMI 5 meter untuk menghubungkan laptop ke proyektor atau layar.',
    condition: 'baik',
    total_stock: 8,
  },
];

function futureDemoDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

const DEMO_DATE_1 = futureDemoDate(3);
const DEMO_DATE_2 = futureDemoDate(6);
const DEMO_DATE_3 = futureDemoDate(1);

const INITIAL_DEMO_ROOM_LOANS: RoomLoanItem[] = [
  {
    id: 501,
    user_id: 3,
    room_id: 22,
    event_name: 'Musyawarah Kerja Himpunan RPL',
    organization_name: 'Himpunan Mahasiswa RPL',
    pic_name: 'Alya Rahmadani',
    pic_phone: '081234567890',
    purpose: 'Musyawarah Kerja Himpunan RPL',
    event_description: 'Rapat kerja program divisi semester genap.',
    booking_date: DEMO_DATE_1,
    day_of_week: formatIsoDateToDayOfWeek(DEMO_DATE_1),
    day_name: getIndonesianDayNameFromDate(DEMO_DATE_1),
    start_time: '13:00',
    end_time: '15:30',
    time_input_mode: 'slot',
    start_at: `${DEMO_DATE_1}T13:00:00Z`,
    end_at: `${DEMO_DATE_1}T15:30:00Z`,
    attendee_count: 55,
    status: 'awaiting_final_document',
    status_label: 'Menunggu Dokumen Final',
    execution_status: 'upcoming',
    is_holding_slot: true,
    is_blocking_slot: true,
    has_items: true,
    all_items_returned: false,
    revision_note: null,
    rejection_reason: null,
    notes: 'Mengurus tanda tangan basah dan cap Akademik di luar aplikasi.',
    final_document_submitted_at: null,
    archived_at: null,
    items_returned_at: null,
    expires_at: `${DEMO_DATE_1}T13:00:00Z`,
    reviewed_at: null,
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
    items: [
      {
        id: 8001,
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
      {
        id: 8002,
        item_id: 102,
        item_code: 'MIC-01',
        item_name: 'Mikrofon Wireless Set',
        item_category: 'Audio',
        quantity: 2,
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
    documents: [],
  },
  {
    id: 502,
    user_id: 3,
    room_id: 14,
    event_name: 'Workshop UI/UX Kampus Cibiru',
    organization_name: 'Himpunan Mahasiswa RPL',
    pic_name: 'Rafi Pratama',
    pic_phone: '081299887766',
    purpose: 'Workshop UI/UX Kampus Cibiru',
    event_description: 'Pelatihan desain antarmuka untuk mahasiswa baru.',
    booking_date: DEMO_DATE_2,
    day_of_week: formatIsoDateToDayOfWeek(DEMO_DATE_2),
    day_name: getIndonesianDayNameFromDate(DEMO_DATE_2),
    start_time: '09:00',
    end_time: '12:00',
    time_input_mode: 'manual',
    start_at: `${DEMO_DATE_2}T09:00:00Z`,
    end_at: `${DEMO_DATE_2}T12:00:00Z`,
    attendee_count: 35,
    status: 'completed',
    status_label: 'Selesai',
    execution_status: 'upcoming',
    is_holding_slot: true,
    is_blocking_slot: true,
    has_items: false,
    all_items_returned: true,
    revision_note: null,
    rejection_reason: null,
    notes: null,
    final_document_submitted_at: new Date(Date.now() - 86400_000).toISOString(),
    archived_at: new Date().toISOString(),
    items_returned_at: null,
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
    items: [],
    user: {
      id: 3,
      name: 'Himpunan Mahasiswa RPL',
      email: 'org.hima@friday.upi.edu',
      nim_nip: 'ORG-HIMA-RPL',
    },
    reviewer: { id: 5, name: 'Petugas Arsip' },
    archived_by: { id: 5, name: 'Petugas Arsip' },
    documents: [
      {
        id: 7006,
        room_loan_id: 502,
        document_type: 'final',
        document_type_label: 'Dokumen Final',
        version: 1,
        is_current: true,
        original_filename: 'Dokumen-Final-Workshop-UIUX.pdf',
        mime_type: 'application/pdf',
        size_bytes: 340000,
        download_url: '/api/v1/room-loan-documents/7006/download',
        uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
        created_at: new Date().toISOString(),
      },
    ],
  },
  {
    id: 503,
    user_id: 3,
    room_id: null,
    event_name: 'Expo UKM & Stand Bazar',
    organization_name: 'Himpunan Mahasiswa RPL',
    pic_name: 'Nadia Kusuma',
    pic_phone: '081355667788',
    purpose: 'Expo UKM & Stand Bazar',
    event_description: 'Peminjaman peralatan stand luar ruangan.',
    booking_date: DEMO_DATE_3,
    day_of_week: formatIsoDateToDayOfWeek(DEMO_DATE_3),
    day_name: getIndonesianDayNameFromDate(DEMO_DATE_3),
    start_time: '08:00',
    end_time: '16:00',
    time_input_mode: 'manual',
    start_at: `${DEMO_DATE_3}T08:00:00Z`,
    end_at: `${DEMO_DATE_3}T16:00:00Z`,
    attendee_count: null,
    status: 'awaiting_item_return',
    status_label: 'Menunggu Pengembalian Barang',
    execution_status: 'upcoming',
    is_holding_slot: true,
    is_blocking_slot: true,
    has_items: true,
    all_items_returned: false,
    revision_note: null,
    rejection_reason: null,
    notes: 'Peminjaman barang saja di halaman gedung A.',
    final_document_submitted_at: new Date(
      Date.now() - 2 * 86400_000,
    ).toISOString(),
    archived_at: new Date(Date.now() - 86400_000).toISOString(),
    items_returned_at: null,
    expires_at: null,
    reviewed_at: new Date(Date.now() - 86400_000).toISOString(),
    created_at: new Date(Date.now() - 4 * 86400_000).toISOString(),
    room: null,
    items: [
      {
        id: 8003,
        item_id: 105,
        item_code: 'TND-01',
        item_name: 'Tenda Stand Kegiatan',
        item_category: 'Logistik',
        quantity: 2,
        is_returned_checked: false,
        returned_checked_at: null,
        returned_checked_by: null,
        return_condition_note: null,
        status: 'reserved',
      },
      {
        id: 8004,
        item_id: 103,
        item_code: 'SND-01',
        item_name: 'Sound System Portable',
        item_category: 'Audio',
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
    reviewer: { id: 5, name: 'Petugas Arsip' },
    archived_by: { id: 5, name: 'Petugas Arsip' },
    documents: [
      {
        id: 7007,
        room_loan_id: 503,
        document_type: 'final',
        document_type_label: 'Dokumen Final',
        version: 1,
        is_current: true,
        original_filename: 'Dokumen-Final-Expo-UKM.pdf',
        mime_type: 'application/pdf',
        size_bytes: 280000,
        download_url: '/api/v1/room-loan-documents/7007/download',
        uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
        created_at: new Date(Date.now() - 2 * 86400_000).toISOString(),
      },
    ],
  },
];

let demoRoomLoansStore: RoomLoanItem[] = INITIAL_DEMO_ROOM_LOANS.map(
  (item) => ({
    ...item,
    items: [...item.items],
    documents: [...item.documents],
  }),
);

let demoOrgNotificationsStore: OrgNotificationItem[] = [
  {
    id: 'org-notif-1',
    data: {
      type: 'room_loan_status',
      room_loan_id: 501,
      status: 'awaiting_final_document',
      title:
        'Pengajuan "Musyawarah Kerja Himpunan RPL" tersimpan. Silakan unggah dokumen final setelah tanda tangan basah dan cap lengkap.',
    },
    read_at: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'org-notif-2',
    data: {
      type: 'room_loan_status',
      room_loan_id: 502,
      status: 'completed',
      title:
        'Dokumen final "Workshop UI/UX Kampus Cibiru" telah diverifikasi Arsip dan masuk arsip digital.',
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
        title,
      },
      read_at: null,
      created_at: new Date().toISOString(),
    },
    ...demoOrgNotificationsStore,
  ];
}

export async function fetchOrgCalendar(month: string): Promise<RoomLoanItem[]> {
  if (!shouldUseBackendApi()) {
    return demoRoomLoansStore.filter(
      (loan) =>
        (loan.booking_dates ?? [loan.booking_date]).some((date) =>
          date.startsWith(month),
        ) &&
        loan.status !== 'cancelled' &&
        loan.status !== 'expired',
    );
  }

  const res = await apiRequest<{ data: RoomLoanItem[] }>(
    `/api/v1/organisasi/calendar?month=${encodeURIComponent(month)}`,
  );
  return res.data;
}

const INITIAL_LOAN_ITEM_CODES = new Set(
  INITIAL_LOAN_ITEMS.map((item) => item.code.trim().toLowerCase()),
);

function syncDemoStorageStocks(): void {
  if (
    typeof window === 'undefined' ||
    !window.localStorage.getItem(STORAGE_KEY)
  ) {
    return;
  }

  const state = loadLoanState();
  const reservedByCode = new Map<string, number>();

  for (const loan of demoRoomLoansStore) {
    if (loan.status === 'cancelled' || loan.status === 'expired') {
      continue;
    }

    const loanMaxByCode = new Map<string, number>();
    for (const entry of loan.items) {
      if (
        entry.is_returned_checked ||
        entry.status === 'returned' ||
        entry.status === 'cancelled'
      ) {
        continue;
      }
      const codeKey = (entry.item_code ?? '').trim().toLowerCase();
      if (!codeKey) continue;
      loanMaxByCode.set(
        codeKey,
        Math.max(loanMaxByCode.get(codeKey) ?? 0, entry.quantity),
      );
    }

    for (const [codeKey, qty] of loanMaxByCode) {
      reservedByCode.set(codeKey, (reservedByCode.get(codeKey) ?? 0) + qty);
    }
  }

  const nextItems = state.items.map((item) => {
    const reserved = reservedByCode.get(item.code.trim().toLowerCase()) ?? 0;
    return {
      ...item,
      availableStock: Math.max(0, item.totalStock - reserved),
    };
  });

  saveLoanState(nextItems, state.records);
}

function getEffectiveDemoItemsCatalog(): Array<{
  id: number;
  code: string;
  name: string;
  category: string;
  description: string;
  condition: string;
  total_stock: number;
  max_per_loan: number | null;
}> {
  const { items: storedItems } = loadLoanState();
  const hasStoredOverride =
    typeof window !== 'undefined' &&
    Boolean(window.localStorage.getItem(STORAGE_KEY));

  const storedByCode = new Map(
    storedItems.map((item) => [item.code.trim().toLowerCase(), item]),
  );
  const baseCodes = new Set(
    DEMO_ITEMS_CATALOG.map((item) => item.code.trim().toLowerCase()),
  );

  const mergedBase = DEMO_ITEMS_CATALOG.flatMap((base) => {
    const codeKey = base.code.trim().toLowerCase();
    const matched = storedByCode.get(codeKey);
    if (matched) {
      return [
        {
          ...base,
          name: matched.name,
          category: matched.categoryLabel || base.category,
          description:
            matched.description || matched.subtitle || base.description,
          total_stock: matched.totalStock,
          max_per_loan: hasStoredOverride
            ? Math.max(1, matched.maxPerLoan.organisasi_mahasiswa)
            : null,
        },
      ];
    }

    if (hasStoredOverride && INITIAL_LOAN_ITEM_CODES.has(codeKey)) {
      return [];
    }

    return [{ ...base, max_per_loan: null }];
  });

  const extraItems = storedItems
    .filter((item) => !baseCodes.has(item.code.trim().toLowerCase()))
    .map((item, index) => ({
      id: 1000 + index,
      code: item.code,
      name: item.name,
      category: item.categoryLabel || 'Umum',
      description: item.description || item.subtitle || '',
      condition: 'baik',
      total_stock: item.totalStock,
      max_per_loan: hasStoredOverride
        ? Math.max(1, item.maxPerLoan.organisasi_mahasiswa)
        : null,
    }));

  return [...mergedBase, ...extraItems];
}

export async function fetchItemAvailability(params: {
  booking_date: string;
  start_time: string;
  end_time: string;
  ignore_room_loan_id?: number;
}): Promise<ItemAvailabilityEntry[]> {
  if (!shouldUseBackendApi()) {
    const reservedByItem = new Map<number, number>();
    for (const loan of demoRoomLoansStore) {
      if (
        loan.id === params.ignore_room_loan_id ||
        loan.status === 'completed' ||
        loan.status === 'cancelled' ||
        loan.status === 'expired'
      ) {
        continue;
      }
      const loanMaxByItem = new Map<number, number>();
      for (const entry of loan.items) {
        if (
          entry.is_returned_checked ||
          entry.status === 'returned' ||
          entry.status === 'cancelled'
        ) {
          continue;
        }
        loanMaxByItem.set(
          entry.item_id,
          Math.max(loanMaxByItem.get(entry.item_id) ?? 0, entry.quantity),
        );
      }
      for (const [itemId, qty] of loanMaxByItem) {
        reservedByItem.set(itemId, (reservedByItem.get(itemId) ?? 0) + qty);
      }
    }

    return getEffectiveDemoItemsCatalog().map((item) => {
      const reserved = reservedByItem.get(item.id) ?? 0;
      return {
        ...item,
        reserved_quantity: reserved,
        available_quantity: Math.max(0, item.total_stock - reserved),
      };
    });
  }

  const qs = new URLSearchParams({
    booking_date: params.booking_date,
    start_time: params.start_time,
    end_time: params.end_time,
  });
  if (params.ignore_room_loan_id) {
    qs.set('ignore_room_loan_id', String(params.ignore_room_loan_id));
  }
  const res = await apiRequest<{ data: ItemAvailabilityEntry[] }>(
    `/api/v1/facilities/items/availability?${qs.toString()}`,
  );
  return res.data;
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
        (loan.booking_dates ?? [loan.booking_date]).includes(date) &&
        loan.status !== 'cancelled' &&
        loan.status !== 'expired' &&
        loan.start_time &&
        loan.end_time,
    )
    .map((loan) => ({
      slot_type:
        loan.status === 'completed' || loan.status === 'awaiting_item_return'
          ? 'organization'
          : 'organization_pending',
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
      target_date: date,
      origin_label: null,
      is_merge: false,
      course: null,
      lecturer: null,
      student_class: null,
      merged_classes: [],
      total_student_count: loan.attendee_count ?? 0,
      organization_booking: {
        room_loan_id: loan.id,
        event_name: loan.event_name,
        organization_name: loan.organization_name,
        pic_name: loan.pic_name,
        attendee_count: loan.attendee_count ?? 0,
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
    day_name: getIndonesianDayNameFromDate(date) ?? 'Senin',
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
): Promise<RoomLoanItem> {
  if (!shouldUseBackendApi()) {
    const startTime =
      payload.date_schedules?.[0]?.start_time ?? payload.start_time ?? '09:30';
    const endTime =
      payload.date_schedules?.[0]?.end_time ?? payload.end_time ?? '11:10';
    const dates = payload.booking_dates ?? [payload.booking_date];
    const roomSummaries =
      payload.room_summaries && payload.room_summaries.length > 0
        ? payload.room_summaries
        : payload.room_summary
          ? [payload.room_summary]
          : [null];

    const demoIdentity = resolveOrgProfileIdentity(DEMO_ORGANISASI_USER);
    const createdList: RoomLoanItem[] = [];
    let nextId = Math.max(500, ...demoRoomLoansStore.map((item) => item.id));

    const effectiveCatalog = getEffectiveDemoItemsCatalog();
    for (const entry of payload.items ?? []) {
      const catalog = effectiveCatalog.find((c) => c.id === entry.item_id);
      if (
        catalog?.max_per_loan != null &&
        entry.quantity > catalog.max_per_loan
      ) {
        throw new ApiError(
          `Jumlah barang "${catalog.name}" (${entry.quantity} unit) melebihi batas maksimal peminjaman organisasi (${catalog.max_per_loan} unit).`,
          422,
          'item_max_per_loan_exceeded',
        );
      }
    }

    for (let rIdx = 0; rIdx < roomSummaries.length; rIdx++) {
      nextId += 1;
      const roomSummary = roomSummaries[rIdx];
      const roomId =
        roomSummary?.id ?? payload.room_ids?.[rIdx] ?? payload.room_id ?? null;
      const demoItems: RoomLoanItemEntry[] =
        rIdx === 0
          ? dates.flatMap((date, dateIndex) =>
              (payload.items ?? []).map((entry, index) => {
                const catalog = effectiveCatalog.find(
                  (c) => c.id === entry.item_id,
                );
                return {
                  id:
                    Date.now() +
                    dateIndex * (payload.items?.length ?? 0) +
                    index,
                  booking_date: date,
                  item_id: entry.item_id,
                  item_code: entry.item_code ?? catalog?.code ?? null,
                  item_name: entry.item_name ?? catalog?.name ?? 'Barang',
                  item_category:
                    entry.item_category ?? catalog?.category ?? null,
                  quantity: entry.quantity,
                  is_returned_checked: false,
                  returned_checked_at: null,
                  returned_checked_by: null,
                  return_condition_note: null,
                  status: 'reserved',
                };
              }),
            )
          : [];

      const created: RoomLoanItem = {
        id: nextId,
        user_id: DEMO_ORGANISASI_USER.id,
        room_id: roomId,
        event_name: payload.event_name,
        organization_name:
          payload.organization_name?.trim() || demoIdentity.organizationName,
        pic_name: payload.pic_name?.trim() || demoIdentity.picName,
        pic_phone: payload.pic_phone?.trim() || demoIdentity.picPhone,
        purpose: payload.event_name,
        event_description: payload.event_description ?? null,
        booking_date: payload.booking_date,
        booking_dates: dates,
        day_of_week: formatIsoDateToDayOfWeek(payload.booking_date),
        day_name: getIndonesianDayNameFromDate(payload.booking_date),
        start_time: startTime,
        end_time: endTime,
        time_input_mode: payload.time_input_mode,
        start_at: `${payload.booking_date}T${startTime}:00Z`,
        end_at: `${dates.at(-1)}T${endTime}:00Z`,
        attendee_count: roomId ? (payload.attendee_count ?? 1) : null,
        status: 'awaiting_final_document',
        status_label: 'Menunggu Dokumen Final',
        execution_status: 'upcoming',
        is_holding_slot: true,
        is_blocking_slot: true,
        has_items: demoItems.length > 0,
        all_items_returned: demoItems.length === 0,
        revision_note: null,
        rejection_reason: null,
        notes: payload.notes ?? null,
        final_document_submitted_at: null,
        archived_at: null,
        items_returned_at: null,
        expires_at: `${payload.booking_date}T${startTime}:00Z`,
        reviewed_at: null,
        created_at: new Date().toISOString(),
        room: roomSummary,
        items: demoItems,
        user: {
          id: DEMO_ORGANISASI_USER.id,
          name: DEMO_ORGANISASI_USER.name,
          email: DEMO_ORGANISASI_USER.email,
        },
        reviewer: null,
        archived_by: null,
        documents: [],
      };
      createdList.push(created);
    }

    demoRoomLoansStore = [...createdList, ...demoRoomLoansStore];
    syncDemoStorageStocks();
    pushDemoOrgNotification(
      createdList[0],
      `Pengajuan "${createdList[0].event_name}" (${createdList.length > 1 ? `${createdList.length} ruangan` : (createdList[0].room?.short_code ?? createdList[0].room?.code ?? 'Barang')}) berhasil disimpan. Silakan urus tanda tangan manual lalu unggah dokumen final.`,
    );
    return createdList[0];
  }

  await ensureCsrfCookie();
  const body = {
    room_id:
      payload.room_ids && payload.room_ids.length > 1
        ? undefined
        : (payload.room_id ?? null),
    room_ids:
      payload.room_ids && payload.room_ids.length > 1
        ? payload.room_ids
        : undefined,
    event_name: payload.event_name,
    organization_name: payload.organization_name || undefined,
    pic_name: payload.pic_name || undefined,
    pic_phone: payload.pic_phone || undefined,
    event_description: payload.event_description || undefined,
    booking_date: payload.booking_date,
    booking_dates: payload.booking_dates,
    date_schedules: payload.date_schedules,
    time_input_mode: payload.time_input_mode,
    time_slot_ids:
      payload.time_input_mode === 'slot' ? payload.time_slot_ids : undefined,
    start_time:
      payload.time_input_mode === 'manual' ? payload.start_time : undefined,
    end_time:
      payload.time_input_mode === 'manual' ? payload.end_time : undefined,
    attendee_count:
      payload.room_id || (payload.room_ids && payload.room_ids.length > 0)
        ? payload.attendee_count
        : null,
    notes: payload.notes || undefined,
    items:
      payload.items && payload.items.length > 0
        ? payload.items.map((entry) => ({
            item_id: entry.item_id,
            quantity: entry.quantity,
          }))
        : undefined,
  };

  const res = await apiRequest<{ data: RoomLoanItem | RoomLoanItem[] }>(
    '/api/v1/organisasi/room-loans',
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  );
  return Array.isArray(res.data) ? res.data[0] : res.data;
}

export async function uploadFinalDocument(
  loanId: number,
  finalFiles: File | File[],
): Promise<RoomLoanItem> {
  const files = Array.isArray(finalFiles) ? finalFiles : [finalFiles];

  if (!shouldUseBackendApi()) {
    demoRoomLoansStore = demoRoomLoansStore.map((item) => {
      if (item.id !== loanId) return item;
      const prevVersions = item.document_versions ?? item.documents;
      const nextVersion =
        prevVersions.reduce((max, d) => Math.max(max, d.version), 0) + 1;
      const nowIso = new Date().toISOString();
      const newDocs: RoomLoanDocumentItem[] = files.map((file, idx) => ({
        id: Date.now() + idx,
        room_loan_id: loanId,
        document_type: 'final',
        document_type_label: 'Dokumen Final',
        version: nextVersion + idx,
        is_current: true,
        original_filename: file.name,
        mime_type: file.type || 'application/pdf',
        size_bytes: file.size,
        download_url: `/api/v1/room-loan-documents/${Date.now() + idx}/download`,
        uploaded_by: { id: 3, name: DEMO_ORGANISASI_USER.name },
        created_at: nowIso,
      }));
      const updated: RoomLoanItem = {
        ...item,
        status: 'pending_archive_verification',
        status_label: 'Menunggu Verifikasi Arsip',
        final_document_submitted_at: nowIso,
        expires_at: null,
        documents: newDocs,
        document_versions: [
          ...newDocs,
          ...prevVersions.map((d) => ({ ...d, is_current: false })),
        ],
      };
      pushDemoOrgNotification(
        updated,
        `Dokumen final "${updated.event_name}" berhasil diunggah dan menunggu verifikasi Bagian Arsip.`,
      );
      return updated;
    });
    syncDemoStorageStocks();
    return fetchMyRoomLoanDetail(loanId);
  }

  await ensureCsrfCookie();
  const fd = new FormData();
  if (files.length === 1) {
    fd.append('final_file', files[0]);
  } else {
    files.forEach((f) => fd.append('final_files[]', f));
  }

  const res = await apiRequest<{ data: RoomLoanItem }>(
    `/api/v1/organisasi/room-loans/${loanId}/final-document`,
    {
      method: 'POST',
      body: fd,
    },
  );
  return res.data;
}

export async function confirmLoanItemsReturn(
  loanId: number,
  items: ConfirmItemsReturnEntryPayload[],
): Promise<RoomLoanItem> {
  if (!shouldUseBackendApi()) {
    demoRoomLoansStore = demoRoomLoansStore.map((loan) => {
      if (loan.id !== loanId) return loan;
      const nowIso = new Date().toISOString();
      const mapById = new Map(
        items.map((entry) => [entry.item_loan_id, entry]),
      );
      const nextItems = loan.items.map((itemLoan) => {
        const patch = mapById.get(itemLoan.id);
        if (!patch) return itemLoan;
        return {
          ...itemLoan,
          is_returned_checked: patch.is_returned_checked,
          returned_checked_at: patch.is_returned_checked ? nowIso : null,
          returned_checked_by: patch.is_returned_checked
            ? { id: DEMO_ORGANISASI_USER.id, name: DEMO_ORGANISASI_USER.name }
            : null,
          return_condition_note: patch.return_condition_note ?? null,
          status: patch.is_returned_checked ? 'returned' : 'reserved',
        };
      });
      const allReturned = nextItems.every((i) => i.is_returned_checked);
      const updated: RoomLoanItem = {
        ...loan,
        items: nextItems,
        all_items_returned: allReturned,
        status: allReturned ? 'completed' : loan.status,
        status_label: allReturned ? 'Selesai' : loan.status_label,
        items_returned_at: allReturned ? nowIso : loan.items_returned_at,
      };
      if (allReturned) {
        pushDemoOrgNotification(
          updated,
          `Seluruh barang pada "${updated.event_name}" telah dikembalikan. Pengajuan selesai dan masuk arsip digital.`,
        );
      }
      return updated;
    });
    syncDemoStorageStocks();
    return fetchMyRoomLoanDetail(loanId);
  }

  await ensureCsrfCookie();
  const res = await apiRequest<{ data: RoomLoanItem }>(
    `/api/v1/organisasi/room-loans/${loanId}/return-items`,
    {
      method: 'POST',
      body: JSON.stringify({ items }),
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
        is_blocking_slot: false,
        expires_at: null,
        items: item.items.map((entry) => ({ ...entry, status: 'cancelled' })),
      };
      pushDemoOrgNotification(
        updated,
        `Pengajuan "${updated.event_name}" telah dibatalkan.`,
      );
      return updated;
    });
    syncDemoStorageStocks();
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
    if (inline) {
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } else {
      requestFileDownload(blob, doc.original_filename, 'application/pdf');
    }
    return;
  }

  const targetUrl = inline ? `${doc.download_url}?inline=1` : doc.download_url;
  const { blob } = await apiDownloadBlob(targetUrl);
  if (inline) {
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } else {
    requestFileDownload(
      blob,
      doc.original_filename,
      blob.type || 'application/pdf',
    );
  }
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
  await apiRequest(`/api/v1/notifications/${id}/read`, { method: 'POST' });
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
  await apiRequest('/api/v1/notifications/read-all', { method: 'POST' });
}
