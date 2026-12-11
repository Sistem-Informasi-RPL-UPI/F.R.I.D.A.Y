import {
  ApiError,
  apiRequest,
  ensureCsrfCookie,
} from '../../../shared/api/client';

export type UserRole =
  | 'student'
  | 'organization'
  | 'sarpras'
  | 'super_admin'
  | 'admin'
  | 'pj_mata_kuliah'
  | 'organisasi'
  | null;

export interface AuthStudyProgram {
  id: number;
  code: string;
  name: string;
  degree?: string;
}

export interface AuthActivePjAssignment {
  id: number;
  schedule_requirement_id: number | null;
  mata_kuliah_id?: number | null;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  course_code: string | null;
  course_name: string | null;
  class_name: string | null;
  prodi?: string | null;
  sks?: number | null;
  semester?: string | null;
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
  email_verified_at?: string | null;
  activated_at?: string | null;
  profile_completed_at?: string | null;
  organization?: OrganizationProfile | null;
  active_pj_assignment?: AuthActivePjAssignment | null;
}

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

export function getDefaultHomeRoute(role: UserRole): string {
  switch (role) {
    case 'admin':
    case 'super_admin':
    case 'sarpras':
      return '/admin/dashboard';
    case 'pj_mata_kuliah':
      return '/pj/jadwal';
    case 'student':
      return '/pj';
    case 'organisasi':
      return '/organisasi/ruangan';
    case 'organization':
      return '/organisasi';
    default:
      return '/login';
  }
}

export interface OrganizationProfile {
  id: number;
  code: string;
  name: string;
  faculty: string | null;
  logo_url: string | null;
  contact_email: string | null;
  contact_phone: string | null;
}

export interface UniversityDomain {
  id: number | null;
  domain: string;
  is_active: boolean;
  source: 'environment' | 'database';
}

export interface AccountInput {
  name?: string;
  email: string;
  role: AuthUser['role'];
  nim_nip?: string;
  phone?: string;
  organization?: {
    code: string;
    name: string;
    faculty?: string;
    logo_url?: string;
    contact_email?: string;
    contact_phone?: string;
  };
}

export interface ProfileCompletionInput {
  name: string;
  phone?: string;
  nim_nip?: string;
  organization?: {
    code: string;
    name: string;
    faculty?: string;
    logo_url?: string;
    contact_email?: string;
    contact_phone?: string;
  };
}

export interface AccountListMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface AccountListResponse {
  data: AuthUser[];
  meta?: AccountListMeta;
}

export interface ApiResource<T> {
  data: T;
}

export const authQueryKey = ['auth', 'me'] as const;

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

export async function fetchMe(signal?: AbortSignal): Promise<AuthUser | null> {
  try {
    const res = await apiRequest<{ data: AuthUser }>('/api/v1/auth/me', {
      signal,
    });
    return res.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function logout(): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest<void>('/api/v1/auth/logout', { method: 'POST' });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export interface RegisterStudentResult {
  message: string;
  course?: {
    id: number;
    code: string;
    name: string;
    class_name: string;
  } | null;
}

export async function registerStudent(input: {
  email: string;
  token: string;
}): Promise<RegisterStudentResult> {
  await ensureCsrfCookie();
  return apiRequest<RegisterStudentResult>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email.trim(),
      token: input.token.trim().toUpperCase(),
    }),
  });
}

export async function resetPassword(input: {
  token: string;
  email: string;
  password: string;
  password_confirmation: string;
}): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest('/api/v1/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function changePassword(input: {
  current_password: string;
  password: string;
  password_confirmation: string;
}): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest('/api/v1/auth/password/change', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateProfile(
  input: ProfileCompletionInput,
): Promise<AuthUser> {
  await ensureCsrfCookie();
  const res = await apiRequest<{ data: AuthUser }>('/api/v1/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return res.data;
}
