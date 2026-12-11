import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../shared/api/axios';
import { ApiError } from '../../shared/api/client';
import { JadwalProvider } from '../../shared/jadwal';
import { authQueryKey, type AuthUser } from './api/authApi';
import { AdminWorkspaceLayout } from './components/AdminWorkspaceLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { StudentWorkspaceLayout } from './components/StudentWorkspaceLayout';
import { AccountManagementPage } from './pages/AccountManagementPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 1,
    name: 'Test User',
    email: 'user@upi.edu',
    role: 'student',
    nim_nip: null,
    phone: null,
    is_active: true,
    email_verified_at: '2026-01-01T00:00:00.000Z',
    activated_at: '2026-01-01T00:00:00.000Z',
    organization: null,
    ...overrides,
  };
}

function renderAuthRoutes(initialPath: string, initialUser?: AuthUser | null) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  if (initialUser !== undefined) {
    queryClient.setQueryData(authQueryKey, initialUser);
  }
  const view = render(
    <QueryClientProvider client={queryClient}>
      <JadwalProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[
                    'student',
                    'organization',
                    'super_admin',
                    'sarpras',
                  ]}
                />
              }
            >
              <Route element={<StudentWorkspaceLayout />}>
                <Route index element={<div>Borrower Home</div>} />
                <Route
                  path="peminjaman-ruangan"
                  element={<div>Room Loan</div>}
                />
              </Route>
            </Route>
            <Route
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'sarpras']} />
              }
            >
              <Route path="/admin" element={<AdminWorkspaceLayout />}>
                <Route path="dashboard" element={<div>Admin Home</div>} />
                <Route
                  element={<ProtectedRoute allowedRoles={['super_admin']} />}
                >
                  <Route path="users" element={<AccountManagementPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
          </Routes>
        </MemoryRouter>
      </JadwalProvider>
    </QueryClientProvider>,
  );
  return { queryClient, ...view };
}

describe('Identity authentication, route guards, and auth pages', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows loading state while session resolves, then redirects guest to /login', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 401,
        data: { message: 'Unauthenticated', code: 'unauthenticated' },
      },
    });

    renderAuthRoutes('/peminjaman-ruangan');
    const status = screen.getByRole('status', { name: 'Memuat' });
    expect(status).toBeTruthy();
    expect(status.textContent).toBe('');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });
  });

  it('shows recoverable connectivity error when /auth/me fails with network error', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(
      new Error('Network down'),
    );

    renderAuthRoutes('/');

    await waitFor(() => {
      expect(screen.getByText(/Gagal terhubung ke server/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeTruthy();
  });

  it('redirects to /login when 403 account_inactive is thrown during session check', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(
      new ApiError('Akun tidak aktif.', 403, 'account_inactive'),
    );

    renderAuthRoutes('/');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });
  });

  it('handles login submission, CSRF bootstrap, and role-based home redirect', async () => {
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValue({ status: 204, data: undefined });
    const reqSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
      status: 200,
      data: { data: makeUser({ role: 'sarpras', name: 'Sarpras UPI' }) },
    });

    const { queryClient } = renderAuthRoutes('/login');

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'sarpras@upi.edu' },
    });
    fireEvent.change(screen.getByLabelText('Kata Sandi'), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => {
      expect(screen.getByText('Admin Home')).toBeTruthy();
    });
    expect(getSpy).toHaveBeenCalledWith('/sanctum/csrf-cookie');
    expect(reqSpy).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/api/v1/auth/login', method: 'POST' }),
    );
    expect(queryClient.getQueryData<AuthUser>(authQueryKey)?.role).toBe(
      'sarpras',
    );
  });

  it('redirects super_admin straight to /admin/dashboard even when login originated from /', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    vi.spyOn(apiClient, 'request')
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 401,
          data: { message: 'Unauthenticated', code: 'unauthenticated' },
        },
      })
      .mockResolvedValueOnce({
        status: 200,
        data: {
          data: makeUser({ role: 'super_admin', name: 'Super Admin UPI' }),
        },
      });

    renderAuthRoutes('/');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'admin@upi.edu' },
    });
    fireEvent.change(screen.getByLabelText('Kata Sandi'), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => {
      expect(screen.getByText('Admin Home')).toBeTruthy();
    });
    expect(screen.queryByText('Borrower Home')).toBeNull();
  });

  it('enforces 8-character minimum password on registration and reset password', async () => {
    renderAuthRoutes('/register');

    fireEvent.change(screen.getByLabelText('Nama'), {
      target: { value: 'Mahasiswa Uji' },
    });
    fireEvent.change(screen.getByLabelText('Email universitas'), {
      target: { value: 'mhs@upi.edu' },
    });
    fireEvent.change(screen.getByLabelText('Kata sandi'), {
      target: { value: 'short7' },
    });
    fireEvent.change(screen.getByLabelText('Konfirmasi kata sandi'), {
      target: { value: 'short7' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Daftar' }));

    await waitFor(() => {
      expect(screen.getByText('Kata sandi minimal 8 karakter.')).toBeTruthy();
    });

    renderAuthRoutes('/reset-password?token=abc&email=mhs@upi.edu');
    fireEvent.change(screen.getByLabelText('Kata sandi baru'), {
      target: { value: 'short7' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Simpan kata sandi baru' }),
    );

    await waitFor(() => {
      expect(screen.getByText('Kata sandi minimal 8 karakter.')).toBeTruthy();
    });
  });

  it('uses POST to add domain and PATCH to toggle domain in AccountManagementPage', async () => {
    const superAdmin = makeUser({ role: 'super_admin', name: 'Super Admin' });
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    const reqSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (config) => {
        if (config.url === '/api/v1/auth/users' && config.method === 'GET') {
          return { status: 200, data: { data: [superAdmin] } };
        }
        if (
          config.url === '/api/v1/auth/university-domains' &&
          config.method === 'GET'
        ) {
          return {
            status: 200,
            data: {
              data: [
                {
                  id: null,
                  domain: 'upi.edu',
                  is_active: true,
                  source: 'environment',
                },
              ],
            },
          };
        }
        return { status: 200, data: { data: {} } };
      });

    renderAuthRoutes('/admin/users', superAdmin);

    const domainRow = await screen.findByText(
      /upi\.edu — Diizinkan \(environment\)/i,
    );
    fireEvent.click(
      within(domainRow.closest('li')!).getByRole('button', {
        name: 'Nonaktifkan',
      }),
    );
    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/university-domains/upi.edu',
          method: 'PATCH',
          data: { is_active: false },
        }),
      );
    });

    fireEvent.change(screen.getByLabelText('Domain email'), {
      target: { value: 'student.upi.edu' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tambahkan domain' }));
    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/university-domains',
          method: 'POST',
          data: { domain: 'student.upi.edu' },
        }),
      );
    });
  });

  it('clears query cache on logout success and redirects to /login', async () => {
    const student = makeUser({ role: 'student', name: 'Alya' });
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
      status: 204,
      data: undefined,
    });

    const { queryClient } = renderAuthRoutes('/', student);
    expect(queryClient.getQueryData(authQueryKey)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Keluar' }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });
    expect(queryClient.getQueryData(authQueryKey)).toBeUndefined();
  });
});
