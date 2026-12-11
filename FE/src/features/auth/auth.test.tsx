import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router';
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
            <Route
              path="/register"
              element={<Navigate to="/login" replace />}
            />
            <Route
              path="/verify-email"
              element={<Navigate to="/login" replace />}
            />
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

  it('redirects /register and /verify-email to /login and hides self-registration links', async () => {
    renderAuthRoutes('/register');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });
    expect(
      screen.getByText(
        'Akses Portal UPI hanya melalui undangan administrator.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Daftar di sini/i })).toBeNull();
    expect(
      screen.queryByRole('link', { name: /Verifikasi di sini/i }),
    ).toBeNull();

    renderAuthRoutes('/verify-email');
    await waitFor(() => {
      expect(
        screen.getAllByRole('heading', { name: 'Login Akun UPI' }).length,
      ).toBeGreaterThan(0);
    });
  });

  it('enforces 8-character minimum password on reset password', async () => {
    renderAuthRoutes('/reset-password?token=abc&email=mhs@upi.edu');
    fireEvent.change(screen.getByLabelText('Kata sandi baru'), {
      target: { value: 'short7' },
    });
    fireEvent.change(screen.getByLabelText('Konfirmasi kata sandi'), {
      target: { value: 'short7' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Simpan kata sandi baru' }),
    );

    await waitFor(() => {
      expect(screen.getByText('Kata sandi minimal 8 karakter.')).toBeTruthy();
    });
  });

  it('uses 2-step role-first InviteAccountDialog flow with role-specific fields', async () => {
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
        if (config.url === '/api/v1/auth/users' && config.method === 'POST') {
          return { status: 201, data: { data: {} } };
        }
        return { status: 200, data: { data: {} } };
      });

    renderAuthRoutes('/admin/users', superAdmin);

    await screen.findByText('Super Admin');
    fireEvent.click(screen.getByRole('button', { name: 'Undang Akun' }));

    const dialog = await screen.findByRole('dialog');
    const continueBtn = within(dialog).getByRole('button', {
      name: 'Lanjut isi data',
    }) as HTMLButtonElement;
    expect(continueBtn.disabled).toBe(true);

    // Step 1 -> select PJ Mata Kuliah (student)
    fireEvent.click(
      within(dialog).getByRole('button', { name: /PJ Mata Kuliah/i }),
    );
    expect(continueBtn.disabled).toBe(false);
    fireEvent.click(continueBtn);

    // Step 2 -> student requires NIM and hides organization fields
    expect(within(dialog).getByLabelText(/NIM/i)).toBeTruthy();
    expect(within(dialog).queryByText('Profil Organisasi')).toBeNull();

    fireEvent.change(within(dialog).getByLabelText(/Nama Lengkap/i), {
      target: { value: 'Alya PJ' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Email/i), {
      target: { value: 'alya.pj@upi.edu' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Kirim Undangan' }),
    );

    await waitFor(() => {
      expect(
        within(dialog).getByText('NIM wajib diisi untuk akun PJ Mata Kuliah.'),
      ).toBeTruthy();
    });

    // Switch to Ormawa via Ganti Jenis Akun -> shows Profil Organisasi, hides NIM
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Ganti Jenis Akun' }),
    );
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /Organisasi Mahasiswa \(Ormawa\)/i,
      }),
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Lanjut isi data' }),
    );
    expect(within(dialog).getByText('Profil Organisasi')).toBeTruthy();
    expect(within(dialog).queryByLabelText(/NIM|NIP/i)).toBeNull();

    // Switch to Sarpras -> optional NIP, submits cleanly without NIP
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Ganti Jenis Akun' }),
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Petugas Sarpras/i }),
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Lanjut isi data' }),
    );
    expect(within(dialog).getByLabelText(/NIP \(Opsional\)/i)).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText(/Nama Lengkap/i), {
      target: { value: 'Budi Sarpras' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Email/i), {
      target: { value: 'budi.sarpras@upi.edu' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Kirim Undangan' }),
    );

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/users',
          method: 'POST',
          data: {
            name: 'Budi Sarpras',
            email: 'budi.sarpras@upi.edu',
            role: 'sarpras',
          },
        }),
      );
    });

    // Re-open and submit PJ Mata Kuliah with NIM
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Undang Akun' }));
    const dialog2 = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog2).getByRole('button', { name: /PJ Mata Kuliah/i }),
    );
    fireEvent.click(
      within(dialog2).getByRole('button', { name: 'Lanjut isi data' }),
    );
    fireEvent.change(within(dialog2).getByLabelText(/Nama Lengkap/i), {
      target: { value: 'Alya PJ' },
    });
    fireEvent.change(within(dialog2).getByLabelText(/Email/i), {
      target: { value: 'alya.pj@upi.edu' },
    });
    fireEvent.change(within(dialog2).getByLabelText(/NIM/i), {
      target: { value: '2301099' },
    });
    fireEvent.click(
      within(dialog2).getByRole('button', { name: 'Kirim Undangan' }),
    );

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/users',
          method: 'POST',
          data: {
            name: 'Alya PJ',
            email: 'alya.pj@upi.edu',
            role: 'student',
            nim_nip: '2301099',
          },
        }),
      );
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

    const domainTab = await screen.findByRole('tab', {
      name: /Domain Universitas/i,
    });
    fireEvent.mouseDown(domainTab, { button: 0 });
    fireEvent.click(domainTab);

    const domainLabel = await screen.findByText('upi.edu');
    fireEvent.click(
      within(domainLabel.closest('li')!).getByRole('button', {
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
