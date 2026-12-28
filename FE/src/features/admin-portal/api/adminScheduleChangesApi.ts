import { apiRequest, ensureCsrfCookie } from '../../../shared/api/client';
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

export async function fetchAdminPjAssignments(
  status?: string,
): Promise<PjAssignmentItem[]> {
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
  const res = await apiRequest<{ data: ScheduleChangeDeadlineSetting }>(
    '/api/v1/admin/settings/schedule-changes',
  );
  return res.data;
}

export async function updateScheduleChangeSettings(
  days: number,
): Promise<ScheduleChangeDeadlineSetting> {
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
