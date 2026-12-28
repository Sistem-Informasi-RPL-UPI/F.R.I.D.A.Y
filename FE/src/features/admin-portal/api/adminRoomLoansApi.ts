import { apiRequest, ensureCsrfCookie } from '../../../shared/api/client';
import { type RoomLoanItem } from '../../organisasi';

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

export async function fetchAdminRoomLoans(filters?: {
  status?: string;
  archived_only?: boolean;
  search?: string;
}): Promise<RoomLoanItem[]> {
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

export async function fetchAdminRoomLoanDetail(
  loanId: number,
): Promise<RoomLoanItem> {
  const res = await apiRequest<{ data: RoomLoanItem }>(
    `/api/v1/admin/room-loans/${loanId}`,
  );
  return res.data;
}

export async function verifyArchiveRoomLoan(
  loanId: number,
  payload: AdminVerifyArchivePayload,
): Promise<RoomLoanItem> {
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
