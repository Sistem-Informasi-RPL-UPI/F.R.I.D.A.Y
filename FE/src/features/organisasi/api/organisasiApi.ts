import {
  apiDownloadBlob,
  apiRequest,
  ensureCsrfCookie,
} from '../../../shared/api/client';
import {
  fetchSharedRoomAvailability,
  type RoomAvailabilityResponse,
  type RoomSummary,
} from '../../../shared/campus-map';
import { requestFileDownload } from '../../../shared/lib/fileDownload';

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

export async function fetchOrgCalendar(month: string): Promise<RoomLoanItem[]> {
  const res = await apiRequest<{ data: RoomLoanItem[] }>(
    `/api/v1/organisasi/calendar?month=${encodeURIComponent(month)}`,
  );
  return res.data;
}

export async function fetchItemAvailability(params: {
  booking_date: string;
  start_time: string;
  end_time: string;
  ignore_room_loan_id?: number;
}): Promise<ItemAvailabilityEntry[]> {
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
  return fetchSharedRoomAvailability(room.id, { date });
}

export async function fetchMyRoomLoans(
  status?: string,
): Promise<RoomLoanItem[]> {
  const query = status && status !== 'all' ? `?status=${status}` : '';
  const res = await apiRequest<{ data: RoomLoanItem[] }>(
    `/api/v1/organisasi/room-loans${query}`,
  );
  return res.data;
}

export async function fetchMyRoomLoanDetail(
  loanId: number | string,
): Promise<RoomLoanItem> {
  const res = await apiRequest<{ data: RoomLoanItem }>(
    `/api/v1/organisasi/room-loans/${loanId}`,
  );
  return res.data;
}

export async function submitOrganizationRoomLoan(
  payload: SubmitOrgRoomLoanPayload,
): Promise<RoomLoanItem> {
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
  const res = await apiRequest<{ data: OrgNotificationItem[] }>(
    '/api/v1/notifications',
  );
  return res.data;
}

export async function markOrgNotificationRead(id: string): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest(`/api/v1/notifications/${id}/read`, { method: 'POST' });
}

export async function markAllOrgNotificationsRead(): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest('/api/v1/notifications/read-all', { method: 'POST' });
}
