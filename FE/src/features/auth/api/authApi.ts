import { apiRequest, ensureCsrfCookie } from '../../../shared/api/client';

export type UserRole = 'admin' | 'pj_mata_kuliah' | 'organisasi' | null;

export interface AuthStudyProgram {
  id: number;
  code: string;
  name: string;
  degree?: string;
}

export interface AuthActivePjAssignment {
  id: number;
  schedule_requirement_id: number;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  course_code: string | null;
  course_name: string | null;
  class_name: string | null;
  lecturer_name: string | null;
  lecturer_nip: string | null;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  nim_nip: string | null;
  study_program_id?: number | null;
  study_program?: AuthStudyProgram | null;
  phone: string | null;
  is_active: boolean;
  active_pj_assignment?: AuthActivePjAssignment | null;
}

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

export function getDefaultHomeRoute(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'pj_mata_kuliah':
      return '/pj/jadwal';
    case 'organisasi':
      return '/organisasi/ruangan';
    default:
      return '/login';
  }
}

export async function login(
  email: string,
  password: string,
): Promise<AuthUser> {
  await ensureCsrfCookie();
  const res = await apiRequest<{ data: AuthUser }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return res.data;
}

export async function fetchMe(): Promise<AuthUser> {
  const res = await apiRequest<{ data: AuthUser }>('/api/v1/auth/me');
  return res.data;
}

export async function logout(): Promise<void> {
  await apiRequest<void>('/api/v1/auth/logout', { method: 'POST' });
}
