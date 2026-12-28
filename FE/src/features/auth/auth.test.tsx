import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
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
import { ChangePasswordForm } from './components/ChangePasswordForm';
import { ProfileBiodataForm } from './components/ProfileBiodataForm';
import { ProfilePhotoUpload } from './components/ProfilePhotoUpload';
import { ProtectedRoute } from './components/ProtectedRoute';
import { StudentWorkspaceLayout } from './components/StudentWorkspaceLayout';
import { AboutPage } from './pages/AboutPage';
import { AccountManagementPage } from './pages/AccountManagementPage';
import { CompleteProfilePage } from './pages/CompleteProfilePage';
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
            <Route element={<ProtectedRoute />}>
              <Route
                path="/complete-profile"
                element={<CompleteProfilePage />}
              />
            </Route>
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
                <Route path="pj" element={<div>PJ Home</div>} />
                <Route path="organisasi" element={<div>Organisasi Home</div>} />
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
            <Route path="/about" element={<AboutPage />} />
            <Route path="/register" element={<RegisterPage />} />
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
    vi.unstubAllEnvs();
  });

  it.each(['/login', '/register'])(
    'shows campus Academic Office help on %s',
    (path) => {
      renderAuthRoutes(path);

      fireEvent.click(screen.getByRole('button', { name: 'Hubungi Akademik' }));

      const dialog = screen.getByRole('dialog', { name: 'Bantuan Akademik' });
      expect(
        within(dialog).getByText(/datang ke bagian Akademik/i),
      ).toBeTruthy();
    },
  );

  it('shows loading state while session resolves, then redirects guest to /login', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 401,
        data: { message: 'Unauthenticated', code: 'unauthenticated' },
      },
    });

    renderAuthRoutes('/peminjaman-ruangan');
    expect(screen.getByRole('status').textContent).toBe('Memeriksa sesi Anda…');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });
  });

  it('shows recoverable connectivity error when /auth/me fails with network error', async () => {
    const request = vi
      .spyOn(apiClient, 'request')
      .mockRejectedValueOnce(new ApiError('Network down', 0))
      .mockResolvedValueOnce({ status: 200, data: { data: makeUser() } });

    renderAuthRoutes('/peminjaman-ruangan');

    expect(
      await screen.findByRole('heading', { name: 'Gagal terhubung ke server' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText('Room Loan')).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('suggests waiting instead of troubleshooting the network on a server error', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(
      new ApiError('Service unavailable', 503),
    );
    renderAuthRoutes('/');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Tunggu sebentar');
    expect(alert.textContent).not.toContain('koneksi internet');
  });

  it('resumes a paused session check after reconnecting', async () => {
    const request = vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
      status: 200,
      data: { data: makeUser() },
    });
    onlineManager.setOnline(false);
    try {
      renderAuthRoutes('/');
      expect(
        await screen.findByRole('heading', {
          name: 'Tidak ada koneksi internet',
        }),
      ).toBeTruthy();
      expect(request).not.toHaveBeenCalled();
    } finally {
      onlineManager.setOnline(true);
    }
    expect(await screen.findByText('Borrower Home')).toBeTruthy();
  });

  it('shows access guidance without requesting a forbidden session again', async () => {
    const request = vi
      .spyOn(apiClient, 'request')
      .mockRejectedValue(new ApiError('Forbidden', 403));
    renderAuthRoutes('/');

    expect(
      await screen.findByRole('heading', { name: 'Akses tidak diizinkan' }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Ke halaman masuk' })
        .getAttribute('href'),
    ).toBe('/login');
    expect(request).toHaveBeenCalledTimes(1);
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

  it('redirects organization accounts to /organisasi and student accounts to /pj after login', async () => {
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
          data: makeUser({ role: 'organization', name: 'Ketua HIMARPL' }),
        },
      });

    const orgView = renderAuthRoutes('/pj');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'himarpl@upi.edu' },
    });
    fireEvent.change(screen.getByLabelText('Kata Sandi'), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => {
      expect(screen.getByText('Organisasi Home')).toBeTruthy();
    });
    expect(screen.queryByText('PJ Home')).toBeNull();
    orgView.unmount();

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
          data: makeUser({ role: 'student', name: 'Alya Mahasiswa' }),
        },
      });

    renderAuthRoutes('/');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'alya@upi.edu' },
    });
    fireEvent.change(screen.getByLabelText('Kata Sandi'), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => {
      expect(screen.getByText('PJ Home')).toBeTruthy();
    });
    expect(screen.queryByText('Organisasi Home')).toBeNull();
  });

  it('lets students open self-registration from the login page', async () => {
    renderAuthRoutes('/login');
    fireEvent.click(
      screen.getByRole('link', { name: 'Daftar dengan email universitas' }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Buat akun mahasiswa' }),
      ).toBeTruthy();
    });
    expect(screen.getByLabelText('Email universitas')).toBeTruthy();
  });

  it('redirects the old verification page to login', async () => {
    renderAuthRoutes('/verify-email');
    await waitFor(() => {
      expect(
        screen.getAllByRole('heading', { name: 'Login Akun UPI' }).length,
      ).toBeGreaterThan(0);
    });
  });

  it('enforces 8-character minimum and at least 1 digit on reset password', async () => {
    const reqSpy = vi.spyOn(apiClient, 'request');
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

    fireEvent.change(screen.getByLabelText('Kata sandi baru'), {
      target: { value: 'abcdefgh' },
    });
    fireEvent.change(screen.getByLabelText('Konfirmasi kata sandi'), {
      target: { value: 'abcdefgh' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Simpan kata sandi baru' }),
    );

    await waitFor(() => {
      expect(
        screen.getByText('Kata sandi harus mengandung minimal 1 angka.'),
      ).toBeTruthy();
    });
    expect(reqSpy).not.toHaveBeenCalled();
  });

  it('shows immediate red hints and requirement states while typing on ResetPasswordPage and ChangePasswordForm', async () => {
    const resetView = renderAuthRoutes(
      '/reset-password?token=abc&email=mhs@upi.edu',
    );

    const minLengthItem = screen.getByText('Minimal 8 karakter').closest('li')!;
    const numberItem = screen
      .getByText('Mengandung angka (0–9)')
      .closest('li')!;
    const alphanumericItem = screen
      .getByText('Hanya huruf dan angka')
      .closest('li')!;

    expect(minLengthItem.getAttribute('data-state')).toBe('idle');
    expect(numberItem.getAttribute('data-state')).toBe('idle');
    expect(alphanumericItem.getAttribute('data-state')).toBe('idle');
    expect(screen.queryByText('Konfirmasi kata sandi wajib diisi.')).toBeNull();

    const resetInput = screen.getByLabelText('Kata sandi baru');
    fireEvent.change(resetInput, { target: { value: 'abcdefgh' } });

    await waitFor(() => {
      expect(
        screen.getByText('Kata sandi harus mengandung minimal 1 angka.'),
      ).toBeTruthy();
    });
    expect(minLengthItem.getAttribute('data-state')).toBe('valid');
    expect(numberItem.getAttribute('data-state')).toBe('invalid');
    expect(alphanumericItem.getAttribute('data-state')).toBe('valid');
    expect(screen.queryByText('Konfirmasi kata sandi wajib diisi.')).toBeNull();

    fireEvent.change(resetInput, { target: { value: 'abcdefgh1!' } });
    await waitFor(() => {
      expect(
        screen.getByText('Kata sandi hanya boleh mengandung huruf dan angka.'),
      ).toBeTruthy();
    });
    expect(alphanumericItem.getAttribute('data-state')).toBe('invalid');

    fireEvent.change(resetInput, { target: { value: 'abcdefgh1' } });
    await waitFor(() => {
      expect(
        screen.queryByText('Kata sandi harus mengandung minimal 1 angka.'),
      ).toBeNull();
      expect(
        screen.queryByText(
          'Kata sandi hanya boleh mengandung huruf dan angka.',
        ),
      ).toBeNull();
    });
    expect(minLengthItem.getAttribute('data-state')).toBe('valid');
    expect(numberItem.getAttribute('data-state')).toBe('valid');
    expect(alphanumericItem.getAttribute('data-state')).toBe('valid');

    resetView.unmount();

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ChangePasswordForm onCancel={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const changeMinItem = screen.getByText('Minimal 8 karakter').closest('li')!;
    const changeNumItem = screen
      .getByText('Mengandung angka (0–9)')
      .closest('li')!;
    const changeAlphaItem = screen
      .getByText('Hanya huruf dan angka')
      .closest('li')!;
    expect(changeMinItem.getAttribute('data-state')).toBe('idle');
    expect(changeNumItem.getAttribute('data-state')).toBe('idle');
    expect(changeAlphaItem.getAttribute('data-state')).toBe('idle');

    const changeNewInput = screen.getByLabelText(/^Kata Sandi Baru/i);
    fireEvent.change(changeNewInput, { target: { value: 'abcdefgh' } });

    await waitFor(() => {
      expect(
        screen.getByText('Kata sandi harus mengandung minimal 1 angka.'),
      ).toBeTruthy();
    });
    expect(changeMinItem.getAttribute('data-state')).toBe('valid');
    expect(changeNumItem.getAttribute('data-state')).toBe('invalid');
    expect(changeAlphaItem.getAttribute('data-state')).toBe('valid');
    expect(screen.queryByText('Konfirmasi kata sandi wajib diisi.')).toBeNull();

    fireEvent.change(changeNewInput, { target: { value: 'abc@1234' } });
    await waitFor(() => {
      expect(
        screen.getByText('Kata sandi hanya boleh mengandung huruf dan angka.'),
      ).toBeTruthy();
    });
    expect(changeAlphaItem.getAttribute('data-state')).toBe('invalid');

    fireEvent.change(changeNewInput, { target: { value: 'abcdefgh1' } });
    await waitFor(() => {
      expect(
        screen.queryByText('Kata sandi harus mengandung minimal 1 angka.'),
      ).toBeNull();
      expect(
        screen.queryByText(
          'Kata sandi hanya boleh mengandung huruf dan angka.',
        ),
      ).toBeNull();
    });
    expect(changeMinItem.getAttribute('data-state')).toBe('valid');
    expect(changeNumItem.getAttribute('data-state')).toBe('valid');
    expect(changeAlphaItem.getAttribute('data-state')).toBe('valid');
  });

  it('enforces 150 KB minimum and 1 MB maximum photo upload size on ProfilePhotoUpload', () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:preview-photo');
    const revokeObjectUrlSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const onFileChange = vi.fn();

    render(
      <ProfilePhotoUpload
        id="test-photo-upload"
        label="Foto Profil"
        selectedFile={null}
        removed={false}
        fallbackText="AL"
        onFileChange={onFileChange}
        onRemove={() => {}}
      />,
    );

    const fileInput = screen.getByLabelText('Foto Profil') as HTMLInputElement;

    const tooSmall = new File([new Uint8Array(100 * 1024)], 'small.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [tooSmall] } });
    expect(screen.getByText('Ukuran file minimal 150 KB.')).toBeTruthy();
    expect(onFileChange).not.toHaveBeenCalled();

    const tooLarge = new File([new Uint8Array(1025 * 1024)], 'large.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [tooLarge] } });
    expect(screen.getByText('Ukuran file maksimal 1 MB.')).toBeTruthy();
    expect(onFileChange).not.toHaveBeenCalled();

    const validFile = new File([new Uint8Array(200 * 1024)], 'valid.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [validFile] } });
    expect(screen.queryByText('Ukuran file minimal 150 KB.')).toBeNull();
    expect(screen.queryByText('Ukuran file maksimal 1 MB.')).toBeNull();
    expect(onFileChange).toHaveBeenCalledWith(validFile);

    createObjectUrlSpy.mockRestore();
    revokeObjectUrlSpy.mockRestore();
  });

  it('toggles password visibility independently on LoginPage and ResetPasswordPage', () => {
    const loginView = renderAuthRoutes('/login');
    const loginPasswordInput = screen.getByLabelText(
      'Kata Sandi',
    ) as HTMLInputElement;
    const loginToggle = screen.getByRole('button', {
      name: 'Tampilkan kata sandi',
    });
    expect(loginPasswordInput.type).toBe('password');
    expect(loginToggle.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(loginToggle);
    expect(loginPasswordInput.type).toBe('text');
    expect(
      screen
        .getByRole('button', { name: 'Sembunyikan kata sandi' })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(
      screen.getByRole('button', { name: 'Sembunyikan kata sandi' }),
    );
    expect(loginPasswordInput.type).toBe('password');
    loginView.unmount();

    renderAuthRoutes('/reset-password?token=abc&email=mhs@upi.edu');
    const resetPasswordInput = screen.getByLabelText(
      'Kata sandi baru',
    ) as HTMLInputElement;
    const resetConfirmInput = screen.getByLabelText(
      'Konfirmasi kata sandi',
    ) as HTMLInputElement;

    const passwordToggle = screen.getByRole('button', {
      name: 'Tampilkan kata sandi baru',
    });
    const confirmToggle = screen.getByRole('button', {
      name: 'Tampilkan konfirmasi kata sandi',
    });

    expect(resetPasswordInput.type).toBe('password');
    expect(resetConfirmInput.type).toBe('password');
    expect(passwordToggle.getAttribute('aria-pressed')).toBe('false');
    expect(confirmToggle.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(passwordToggle);
    expect(resetPasswordInput.type).toBe('text');
    expect(resetConfirmInput.type).toBe('password');
    expect(
      screen
        .getByRole('button', { name: 'Sembunyikan kata sandi baru' })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(confirmToggle);
    expect(resetConfirmInput.type).toBe('text');
    expect(
      screen
        .getByRole('button', { name: 'Sembunyikan konfirmasi kata sandi' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('toggles visibility on all ChangePasswordForm fields and enforces digit requirement', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    const reqSpy = vi
      .spyOn(apiClient, 'request')
      .mockResolvedValueOnce({ status: 204, data: undefined });

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ChangePasswordForm onCancel={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const currentInput = screen.getByLabelText(
      /^Kata Sandi Saat Ini/i,
    ) as HTMLInputElement;
    const newInput = screen.getByLabelText(
      /^Kata Sandi Baru/i,
    ) as HTMLInputElement;
    const confirmInput = screen.getByLabelText(
      /^Konfirmasi Kata Sandi Baru/i,
    ) as HTMLInputElement;

    const currentToggle = screen.getByRole('button', {
      name: 'Tampilkan kata sandi saat ini',
    });
    const newToggle = screen.getByRole('button', {
      name: 'Tampilkan kata sandi baru',
    });
    const confirmToggle = screen.getByRole('button', {
      name: 'Tampilkan konfirmasi kata sandi baru',
    });

    expect(currentToggle.getAttribute('aria-pressed')).toBe('false');
    expect(newToggle.getAttribute('aria-pressed')).toBe('false');
    expect(confirmToggle.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(currentToggle);
    fireEvent.click(newToggle);
    fireEvent.click(confirmToggle);

    expect(currentInput.type).toBe('text');
    expect(newInput.type).toBe('text');
    expect(confirmInput.type).toBe('text');
    expect(
      screen
        .getByRole('button', { name: 'Sembunyikan kata sandi saat ini' })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.change(currentInput, { target: { value: 'oldpass123' } });
    fireEvent.change(newInput, { target: { value: 'abcdefgh' } });
    fireEvent.change(confirmInput, { target: { value: 'abcdefgh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Kata Sandi' }));

    await waitFor(() => {
      expect(
        screen.getByText('Kata sandi harus mengandung minimal 1 angka.'),
      ).toBeTruthy();
    });
    expect(reqSpy).not.toHaveBeenCalled();

    fireEvent.change(newInput, { target: { value: 'newpass123' } });
    fireEvent.change(confirmInput, { target: { value: 'newpass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Kata Sandi' }));

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/password/change',
          method: 'POST',
          data: {
            current_password: 'oldpass123',
            password: 'newpass123',
            password_confirmation: 'newpass123',
          },
        }),
      );
    });
  });

  it('parses HTML-escaped &amp;email in ResetPasswordPage and supports Kirim Ulang Tautan', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    const reqSpy = vi
      .spyOn(apiClient, 'request')
      .mockResolvedValue({ status: 202, data: {} });

    const { unmount } = renderAuthRoutes(
      '/reset-password?token=tok123&amp;email=raden%40upi.edu',
    );
    expect(
      screen.queryByText(/Tautan pengaturan ulang tidak lengkap/i),
    ).toBeNull();
    unmount();

    // Incomplete link (missing token, email present) shows Kirim Ulang Tautan button and triggers resend
    renderAuthRoutes('/reset-password?email=raden%40upi.edu');
    expect(
      screen.getByText(/Tautan pengaturan ulang tidak lengkap/i),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kirim Ulang Tautan' }));
    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/forgot-password',
          method: 'POST',
          data: { email: 'raden@upi.edu' },
        }),
      );
    });
  });

  it.each([
    {
      code: 'validation_failed',
      message: 'Data yang dikirim tidak valid.',
      errors: { password_confirmation: ['Konfirmasi kata sandi tidak sama.'] },
      expected: 'Konfirmasi kata sandi tidak sama.',
      canResend: false,
    },
    {
      code: 'validation_failed',
      message: 'Data yang dikirim tidak valid.',
      errors: { email: ['Email pada tautan pengaturan ulang tidak valid.'] },
      expected: 'Email pada tautan pengaturan ulang tidak valid.',
      canResend: true,
    },
    {
      code: 'invalid_reset_token',
      message: 'Token pengaturan ulang tidak valid atau sudah kedaluwarsa.',
      errors: undefined,
      expected: 'Token pengaturan ulang tidak valid atau sudah kedaluwarsa.',
      canResend: true,
    },
  ])('shows "$expected" after a reset password rejection', async (scenario) => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ status: 204 });
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 422,
        data: {
          code: scenario.code,
          message: scenario.message,
          errors: scenario.errors,
        },
      },
    });
    renderAuthRoutes('/reset-password?token=tok123&email=mhs%40upi.edu');

    for (const field of ['Kata sandi baru', 'Konfirmasi kata sandi']) {
      fireEvent.change(screen.getByLabelText(field), {
        target: { value: 'newpass123' },
      });
    }
    fireEvent.click(
      screen.getByRole('button', { name: 'Simpan kata sandi baru' }),
    );

    expect(await screen.findByText(scenario.expected)).toBeTruthy();
    expect(screen.queryByText('Data yang dikirim tidak valid.')).toBeNull();
    expect(
      Boolean(screen.queryByRole('button', { name: 'Kirim Ulang Tautan' })),
    ).toBe(scenario.canResend);
  });

  it('uses invite-only flow for PJ Mata Kuliah and admin-filled fields (without logo) for Ormawa/Sarpras', async () => {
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
    const roleTrigger = within(dialog).getByRole('combobox', {
      name: /Jenis Akun/i,
    });
    expect(roleTrigger.textContent).toContain('PJ Mata Kuliah');
    // PJ Mata Kuliah: invite-only (no Nama/NIM/Profil Organisasi)
    expect(within(dialog).queryByLabelText(/Nama Lengkap/i)).toBeNull();
    expect(within(dialog).queryByLabelText(/NIM|NIP/i)).toBeNull();
    expect(within(dialog).queryByText('Profil Organisasi')).toBeNull();

    // Validate required email and submit PJ invite
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Kirim Undangan' }),
    );
    await waitFor(() => {
      expect(within(dialog).getByText('Email wajib diisi.')).toBeTruthy();
    });

    fireEvent.change(within(dialog).getByLabelText(/Email Tujuan Undangan/i), {
      target: { value: 'alya.pj@upi.edu' },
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
            email: 'alya.pj@upi.edu',
            role: 'student',
          },
        }),
      );
    });

    // Re-open -> switch to Organisasi Mahasiswa: shows Profil Organisasi, hides URL Logo
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Undang Akun' }));
    const dialog2 = await screen.findByRole('dialog');
    const roleTrigger2 = within(dialog2).getByRole('combobox', {
      name: /Jenis Akun/i,
    });
    fireEvent.click(roleTrigger2);
    const ormawaOption = await screen.findByRole('option', {
      name: /Organisasi Mahasiswa \(Ormawa\)/i,
    });
    fireEvent.pointerDown(ormawaOption);
    fireEvent.click(ormawaOption);

    expect(within(dialog2).getByText('Profil Organisasi')).toBeTruthy();
    expect(within(dialog2).queryByLabelText(/URL Logo/i)).toBeNull();

    fireEvent.change(within(dialog2).getByLabelText(/Nama Penanggung Jawab/i), {
      target: { value: 'Ketua HIMA' },
    });
    fireEvent.change(within(dialog2).getByLabelText(/^Email \*/i), {
      target: { value: 'himarpl@upi.edu' },
    });
    fireEvent.change(within(dialog2).getByLabelText(/Kode Organisasi/i), {
      target: { value: 'HIMARPL' },
    });
    fireEvent.change(within(dialog2).getByLabelText(/Nama Organisasi/i), {
      target: { value: 'Himpunan Mahasiswa RPL' },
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
            name: 'Ketua HIMA',
            email: 'himarpl@upi.edu',
            role: 'organization',
            organization: {
              code: 'HIMARPL',
              name: 'Himpunan Mahasiswa RPL',
            },
          },
        }),
      );
    });

    // Re-open -> switch to Petugas Sarpras: optional NIP, submits cleanly
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Undang Akun' }));
    const dialog3 = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog3).getByRole('combobox', { name: /Jenis Akun/i }),
    );
    const sarprasOption = await screen.findByRole('option', {
      name: /Petugas Sarpras/i,
    });
    fireEvent.pointerDown(sarprasOption);
    fireEvent.click(sarprasOption);

    expect(within(dialog3).getByLabelText(/NIP \(Opsional\)/i)).toBeTruthy();
    fireEvent.change(within(dialog3).getByLabelText(/Nama Lengkap/i), {
      target: { value: 'Budi Sarpras' },
    });
    fireEvent.change(within(dialog3).getByLabelText(/^Email \*/i), {
      target: { value: 'budi.sarpras@upi.edu' },
    });
    fireEvent.click(
      within(dialog3).getByRole('button', { name: 'Kirim Undangan' }),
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
  });

  it('opens in-app biodata modal for first-login user with incomplete profile and dismisses it after save', async () => {
    vi.stubEnv('VITE_API_ORIGIN', 'https://api.example.edu');
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:preview-avatar');
    const revokeObjectUrlSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});

    const incompleteStudent = makeUser({
      role: 'student',
      name: 'alya.pj',
      email: 'alya.pj@upi.edu',
      nim_nip: null,
      profile_completed_at: null,
    });
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    const reqSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (config) => {
        if (
          config.url === '/api/v1/auth/study-programs' &&
          config.method === 'GET'
        ) {
          return {
            status: 200,
            data: {
              data: [
                {
                  id: 1,
                  code: 'RPL',
                  name: 'Rekayasa Perangkat Lunak',
                  degree: 'S1',
                },
              ],
            },
          };
        }
        if (config.url === '/api/v1/auth/profile' && config.method === 'POST') {
          return {
            status: 200,
            data: {
              data: makeUser({
                role: 'student',
                name: 'Alya Mahasiswa',
                email: 'alya.pj@upi.edu',
                nim_nip: '2301099',
                study_program_id: 1,
                study_program: {
                  id: 1,
                  code: 'RPL',
                  name: 'Rekayasa Perangkat Lunak',
                  degree: 'S1',
                },
                semester: 5,
                gender: 'P',
                birth_date: '2004-08-17',
                phone: '081234567890',
                address: 'Jl. Cibiru No. 10',
                avatar_url:
                  'http://localhost:8000/api/v1/auth/media/avatars/avatar.png',
                profile_completed_at: '2026-12-11T09:00:00.000Z',
              }),
            },
          };
        }
        return { status: 200, data: { data: {} } };
      });

    renderAuthRoutes('/', incompleteStudent);

    // User stays inside the portal workspace while the forced in-app modal opens
    expect(screen.getByText('Borrower Home')).toBeTruthy();

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', {
        name: 'Lengkapi Biodata Profil',
      }),
    ).toBeTruthy();

    // Smart initial name leaves email-prefix empty so user enters real full name
    const nameInput = within(dialog).getByLabelText(
      /Nama Lengkap/i,
    ) as HTMLInputElement;
    expect(nameInput.value).toBe('');

    fireEvent.change(nameInput, {
      target: { value: 'Alya Mahasiswa' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /Simpan Biodata & Lanjutkan/i,
      }),
    );

    await waitFor(() => {
      expect(
        within(dialog).getByText('Foto profil wajib diunggah.'),
      ).toBeTruthy();
      expect(
        within(dialog).getByText('NIM wajib diisi untuk akun PJ Mata Kuliah.'),
      ).toBeTruthy();
      expect(
        within(dialog).getByText('Program studi wajib dipilih.'),
      ).toBeTruthy();
      expect(within(dialog).getByText('Semester wajib dipilih.')).toBeTruthy();
      expect(
        within(dialog).getByText('Jenis kelamin wajib dipilih.'),
      ).toBeTruthy();
      expect(
        within(dialog).getByText('Tanggal lahir wajib diisi.'),
      ).toBeTruthy();
      expect(
        within(dialog).getByText('Nomor telepon/WhatsApp wajib diisi.'),
      ).toBeTruthy();
      expect(
        within(dialog).getByText('Alamat domisili wajib diisi.'),
      ).toBeTruthy();
    });

    const avatarFile = new File([new Uint8Array(200 * 1024)], 'avatar.png', {
      type: 'image/png',
    });
    const avatarInput = within(dialog).getByLabelText(
      /Foto Profil/i,
    ) as HTMLInputElement;
    fireEvent.change(avatarInput, { target: { files: [avatarFile] } });

    const today = new Date();
    const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const expectedBirthDate = `${firstOfMonth.getFullYear()}-${String(firstOfMonth.getMonth() + 1).padStart(2, '0')}-01`;
    const firstOfMonthLabel = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(firstOfMonth);

    fireEvent.change(within(dialog).getByLabelText(/NIM/i), {
      target: { value: '2301099' },
    });
    fireEvent.click(within(dialog).getByLabelText(/Program Studi/i));
    const prodiOption = await screen.findByRole('option', {
      name: /Rekayasa Perangkat Lunak/i,
    });
    fireEvent.pointerDown(prodiOption, { pointerType: 'mouse' });
    fireEvent.click(prodiOption);

    fireEvent.click(within(dialog).getByLabelText(/^Semester/i));
    const semesterOption = await screen.findByRole('option', {
      name: 'Semester 5',
    });
    fireEvent.pointerDown(semesterOption, { pointerType: 'mouse' });
    fireEvent.click(semesterOption);

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Perempuan' }));
    fireEvent.click(within(dialog).getByLabelText(/Tanggal Lahir/i));

    const calendarDialog = await screen.findByRole('dialog', {
      name: 'Pilih tanggal',
    });
    fireEvent.click(
      within(calendarDialog).getByRole('button', { name: firstOfMonthLabel }),
    );
    expect(screen.queryByRole('dialog', { name: 'Pilih tanggal' })).toBeNull();

    fireEvent.change(within(dialog).getByLabelText(/Nomor Telepon/i), {
      target: { value: '081234567890' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Alamat Domisili/i), {
      target: { value: 'Jl. Cibiru No. 10' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /Simpan Biodata & Lanjutkan/i,
      }),
    );

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/profile',
          method: 'POST',
        }),
      );
    });

    const profileCall = reqSpy.mock.calls.find(
      ([cfg]) => cfg.url === '/api/v1/auth/profile',
    )?.[0];
    expect(profileCall?.data).toBeInstanceOf(FormData);
    const submittedForm = profileCall?.data as FormData;
    expect(submittedForm.get('name')).toBe('Alya Mahasiswa');
    expect(submittedForm.get('nim_nip')).toBe('2301099');
    expect(submittedForm.get('study_program_id')).toBe('1');
    expect(submittedForm.get('semester')).toBe('5');
    expect(submittedForm.get('gender')).toBe('P');
    expect(submittedForm.get('birth_date')).toBe(expectedBirthDate);
    expect(submittedForm.get('phone')).toBe('081234567890');
    expect(submittedForm.get('address')).toBe('Jl. Cibiru No. 10');
    expect(submittedForm.get('avatar')).toBe(avatarFile);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    createObjectUrlSpy.mockRestore();
    revokeObjectUrlSpy.mockRestore();
  });

  it('uploads organization logo as direct image file without URL input inside the in-app biodata modal', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:preview-logo');
    const revokeObjectUrlSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});

    const incompleteOrg = makeUser({
      role: 'organization',
      name: 'Ketua HIMA',
      email: 'himarpl@upi.edu',
      profile_completed_at: null,
      organization: {
        id: 10,
        code: 'HIMARPL',
        name: 'Himpunan Mahasiswa RPL',
        faculty: 'Kampus Cibiru',
        logo_url: null,
        contact_email: null,
        contact_phone: null,
      },
    });

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    const reqSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (config) => {
        if (config.url === '/api/v1/auth/profile' && config.method === 'POST') {
          return {
            status: 200,
            data: {
              data: makeUser({
                role: 'organization',
                name: 'Ketua HIMA',
                email: 'himarpl@upi.edu',
                profile_completed_at: '2026-12-12T07:00:00.000Z',
                organization: {
                  id: 10,
                  code: 'HIMARPL',
                  name: 'Himpunan Mahasiswa RPL',
                  faculty: 'Kampus Cibiru',
                  logo_url:
                    'http://localhost:8000/api/v1/auth/media/organization-logos/logo.png',
                  contact_email: null,
                  contact_phone: null,
                },
              }),
            },
          };
        }
        return { status: 200, data: { data: {} } };
      });

    renderAuthRoutes('/organisasi', incompleteOrg);

    expect(screen.getByText('Organisasi Home')).toBeTruthy();
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByLabelText(/URL Logo/i)).toBeNull();
    const logoInput = within(dialog).getByLabelText(
      /Logo Organisasi/i,
    ) as HTMLInputElement;
    expect(logoInput.type).toBe('file');

    const file = new File([new Uint8Array(200 * 1024)], 'logo.png', {
      type: 'image/png',
    });
    fireEvent.change(logoInput, { target: { files: [file] } });

    fireEvent.change(
      within(dialog).getByLabelText(/Nomor Telepon \/ WhatsApp/i),
      { target: { value: '081234567890' } },
    );

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /Simpan Biodata & Lanjutkan/i,
      }),
    );

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/profile',
          method: 'POST',
        }),
      );
    });

    const profileCall = reqSpy.mock.calls.find(
      ([cfg]) => cfg.url === '/api/v1/auth/profile',
    )?.[0];
    expect(profileCall?.data).toBeInstanceOf(FormData);
    const submittedForm = profileCall?.data as FormData;
    expect(submittedForm.get('organization_logo')).toBe(file);
    expect(submittedForm.get('organization[code]')).toBe('HIMARPL');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    createObjectUrlSpy.mockRestore();
    revokeObjectUrlSpy.mockRestore();
  });

  it('deactivates the selected account only after confirmation', async () => {
    const admin = makeUser({ role: 'super_admin' });
    const student = makeUser({
      id: 42,
      name: 'Alya',
      email: 'alya@upi.edu',
      role: 'student',
    });
    const endpoint = '/api/v1/auth/users/42/deactivate';
    let isActive = true;
    const csrf = vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    const request = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async ({ url }) => {
        if (url === endpoint) {
          isActive = false;
        }
        return {
          status: 200,
          data: {
            data:
              url === '/api/v1/auth/users'
                ? [admin, { ...student, is_active: isActive }]
                : [],
          },
        };
      });
    renderAuthRoutes('/admin/users', admin);

    const deactivate = await screen.findByRole('button', {
      name: 'Nonaktifkan',
    });
    fireEvent.click(deactivate);
    const dialog = screen.getByRole('alertdialog', {
      name: 'Nonaktifkan akun?',
    });
    expect(within(dialog).getByText(/alya@upi\.edu/i)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Batal' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(csrf).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalledWith(
      expect.objectContaining({ url: endpoint }),
    );

    fireEvent.click(deactivate);
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Nonaktifkan akun',
      }),
    );
    expect(
      await screen.findByRole('button', { name: 'Aktifkan' }),
    ).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: endpoint, method: 'POST' }),
    );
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
    let finishLogout!: () => void;
    const pendingLogout = new Promise<void>((resolve) => {
      finishLogout = resolve;
    });
    const request = vi
      .spyOn(apiClient, 'request')
      .mockImplementationOnce(async () => {
        await pendingLogout;
        return { status: 204, data: undefined };
      });

    const { queryClient } = renderAuthRoutes('/', student);
    expect(queryClient.getQueryData(authQueryKey)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Keluar' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ya, keluar' }));
    const busy = await within(dialog).findByRole('button', {
      name: 'Sedang keluar...',
      busy: true,
    });
    expect(busy.hasAttribute('disabled')).toBe(true);
    expect(busy.querySelector('.animate-spin')).toBeTruthy();
    expect(
      within(dialog)
        .getByRole('button', { name: 'Batal' })
        .hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.click(busy);
    expect(request).toHaveBeenCalledTimes(1);
    finishLogout();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Login Akun UPI' }),
      ).toBeTruthy();
    });
    expect(queryClient.getQueryData(authQueryKey)).toBeUndefined();
  });

  it('allows super_admin to resend activation link from AccountManagementPage', async () => {
    const superAdmin = makeUser({ role: 'super_admin', name: 'Super Admin' });
    const unactivatedStudent = makeUser({
      id: 99,
      name: 'raden',
      email: 'raden@upi.edu',
      role: 'student',
      activated_at: null,
      profile_completed_at: null,
    });
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    const reqSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (config) => {
        if (config.url === '/api/v1/auth/users' && config.method === 'GET') {
          return {
            status: 200,
            data: { data: [superAdmin, unactivatedStudent] },
          };
        }
        if (
          config.url === '/api/v1/auth/university-domains' &&
          config.method === 'GET'
        ) {
          return { status: 200, data: { data: [] } };
        }
        return { status: 200, data: { message: 'Tautan dikirim ulang.' } };
      });

    renderAuthRoutes('/admin/users', superAdmin);

    await screen.findByText('raden@upi.edu');
    expect(screen.queryByRole('button', { name: 'Nonaktifkan' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Kirim Ulang Tautan' }));

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/users/99/resend-invite',
          method: 'POST',
        }),
      );
    });
  });

  it('shows and removes individual PJ assignments in the PJ Matkul filter', async () => {
    const superAdmin = makeUser({ role: 'super_admin', name: 'Super Admin' });
    const activePjWithCourses = makeUser({
      id: 101,
      name: 'Alya Rahmadani',
      email: 'alya.pj@upi.edu',
      role: 'student',
      nim_nip: '2201024',
      is_active: true,
      activated_at: '2026-12-01T00:00:00.000Z',
      profile_completed_at: '2026-12-01T01:00:00.000Z',
      active_pj_assignments: [
        {
          id: 1,
          schedule_requirement_id: null,
          mata_kuliah_id: 55,
          status: 'approved',
          rejection_reason: null,
          course_code: 'RPL301',
          course_name: 'Verifikasi dan Validasi Perangkat Lunak',
          class_name: '3A',
          lecturer_name: null,
          lecturer_nip: null,
        },
        {
          id: 2,
          schedule_requirement_id: null,
          mata_kuliah_id: 56,
          status: 'approved',
          rejection_reason: null,
          course_code: 'RPL302',
          course_name: 'Arsitektur Perangkat Lunak',
          class_name: '3B',
          lecturer_name: null,
          lecturer_nip: null,
        },
      ],
    });
    const pendingActivationPj = makeUser({
      id: 102,
      name: 'Ilyasa Putra',
      email: 'ilyasa@upi.edu',
      role: 'student',
      nim_nip: '2409871',
      is_active: true,
      activated_at: null,
      profile_completed_at: null,
      active_pj_assignments: [],
    });
    const inactivePj = makeUser({
      id: 103,
      name: 'Bima Nonaktif',
      email: 'bima@upi.edu',
      role: 'student',
      nim_nip: '2209999',
      is_active: false,
      activated_at: '2026-11-01T00:00:00.000Z',
      profile_completed_at: '2026-11-01T01:00:00.000Z',
      active_pj_assignments: [],
    });

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    let activeAssignments = activePjWithCourses.active_pj_assignments;
    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (config) => {
        if (
          config.url === '/api/v1/admin/pj-assignments/1' &&
          config.method === 'DELETE'
        ) {
          activeAssignments = activeAssignments?.filter(
            (assignment) => assignment.id !== 1,
          );
          return { status: 204, data: undefined };
        }
        if (config.url === '/api/v1/auth/users' && config.method === 'GET') {
          return {
            status: 200,
            data: {
              data: [
                superAdmin,
                {
                  ...activePjWithCourses,
                  active_pj_assignments: activeAssignments,
                },
                pendingActivationPj,
                inactivePj,
              ],
            },
          };
        }
        if (
          config.url === '/api/v1/auth/university-domains' &&
          config.method === 'GET'
        ) {
          return { status: 200, data: { data: [] } };
        }
        return { status: 200, data: { data: {} } };
      });

    renderAuthRoutes('/admin/users', superAdmin);

    await screen.findByText('alya.pj@upi.edu');
    expect(
      screen.queryByRole('columnheader', { name: 'Mata Kuliah PJ' }),
    ).toBeNull();

    fireEvent.click(screen.getByLabelText('Filter jenis akun'));
    const pjOption = await screen.findByRole('option', { name: 'PJ Matkul' });
    fireEvent.pointerDown(pjOption, { pointerType: 'mouse' });
    fireEvent.click(pjOption);

    expect(
      await screen.findByRole('columnheader', { name: 'Mata Kuliah PJ' }),
    ).toBeTruthy();
    expect(screen.getByText('RPL301')).toBeTruthy();
    expect(
      screen.getByText(/Verifikasi dan Validasi Perangkat Lunak \(3A\)/i),
    ).toBeTruthy();
    expect(screen.getByText('RPL302')).toBeTruthy();

    const activeRow = screen.getByText('alya.pj@upi.edu').closest('tr')!;
    const pendingRow = screen.getByText('ilyasa@upi.edu').closest('tr')!;
    const inactiveRow = screen.getByText('bima@upi.edu').closest('tr')!;

    expect(
      within(activeRow).getByRole('button', { name: 'Nonaktifkan' }),
    ).toBeTruthy();
    expect(
      within(pendingRow).queryByRole('button', { name: 'Nonaktifkan' }),
    ).toBeNull();
    expect(
      within(pendingRow).getByRole('button', { name: 'Kirim Ulang Tautan' }),
    ).toBeTruthy();
    expect(within(pendingRow).getByText('Belum klaim MK')).toBeTruthy();
    expect(
      within(inactiveRow).queryByRole('button', { name: 'Nonaktifkan' }),
    ).toBeNull();
    expect(
      within(inactiveRow).getByRole('button', { name: 'Aktifkan' }),
    ).toBeTruthy();

    fireEvent.click(
      within(activeRow).getByRole('button', {
        name: 'Hapus PJ untuk Verifikasi dan Validasi Perangkat Lunak kelas 3A dari akun Alya Rahmadani',
      }),
    );
    const confirmation = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(confirmation).getByRole('button', { name: 'Hapus PJ' }),
    );
    await waitFor(() => {
      expect(requestSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'DELETE',
          url: '/api/v1/admin/pj-assignments/1',
        }),
      );
      expect(screen.queryByText('RPL301')).toBeNull();
    });
    expect(screen.getByText('RPL302')).toBeTruthy();
  });

  it('validates university email only, shows confirmation guiding PJ claim, and handles 422/409 errors on /register', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
      data: undefined,
    });
    const reqSpy = vi
      .spyOn(apiClient, 'request')
      .mockResolvedValueOnce({
        status: 202,
        data: {
          message: 'Tautan aktivasi telah dikirim ke email Anda.',
          course: null,
        },
      })
      .mockRejectedValueOnce(
        new ApiError(
          'Gunakan email universitas yang diizinkan untuk mendaftar.',
          422,
          'university_domain_not_allowed',
        ),
      )
      .mockRejectedValueOnce(
        new ApiError(
          'Email ini sudah terdaftar. Silakan masuk dengan akun Anda.',
          409,
          'email_already_registered',
        ),
      );

    renderAuthRoutes('/register');

    expect(screen.queryByLabelText('Token mata kuliah')).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /Kirim tautan aktivasi/i }),
    );
    expect(
      await screen.findByText('Email universitas wajib diisi.'),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Email universitas'), {
      target: { value: 'invalid-email' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Kirim tautan aktivasi/i }),
    );
    expect(
      await screen.findByText('Masukkan alamat email universitas yang valid.'),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Email universitas'), {
      target: { value: 'mahasiswa@upi.edu' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Kirim tautan aktivasi/i }),
    );

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/auth/register',
          method: 'POST',
          data: { email: 'mahasiswa@upi.edu' },
        }),
      );
    });

    expect(await screen.findByText('mahasiswa@upi.edu')).toBeTruthy();
    expect(screen.getByText(/Jadwal Kelas Saya/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ke Halaman Masuk' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Gunakan email lain' }));
    const emailInput = (await screen.findByLabelText(
      'Email universitas',
    )) as HTMLInputElement;
    expect(emailInput.value).toBe('');

    fireEvent.change(emailInput, { target: { value: 'user@gmail.com' } });
    fireEvent.click(
      screen.getByRole('button', { name: /Kirim tautan aktivasi/i }),
    );

    expect(
      await screen.findByText(
        'Gunakan email universitas yang diizinkan untuk mendaftar.',
      ),
    ).toBeTruthy();

    fireEvent.change(emailInput, { target: { value: 'lain@upi.edu' } });
    fireEvent.click(
      screen.getByRole('button', { name: /Kirim tautan aktivasi/i }),
    );
    expect(
      await screen.findByText(
        'Email ini sudah terdaftar. Silakan masuk dengan akun Anda.',
      ),
    ).toBeTruthy();
  });

  it('allows editing program studi and semester before PJ claim and locks both once approved', () => {
    const studyPrograms = [
      {
        id: 1,
        code: 'RPL',
        name: 'Rekayasa Perangkat Lunak',
        degree: 'S1',
      },
      {
        id: 2,
        code: 'PGPAUD',
        name: 'Pendidikan Guru PAUD',
        degree: 'S1',
      },
    ];
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });

    const studentWithoutClaim = makeUser({
      role: 'student',
      nim_nip: '2301099',
      study_program_id: 1,
      study_program: studyPrograms[0],
      semester: 5,
      phone: '081234567890',
    });

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ProfileBiodataForm
            user={studentWithoutClaim}
            mode="edit"
            studyPrograms={studyPrograms}
            isLive={false}
            onSaved={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const editableProdi = screen.getByLabelText(/Program Studi/i);
    const editableSemester = screen.getByLabelText(/^Semester/i);
    expect(editableProdi.hasAttribute('disabled')).toBe(false);
    expect(editableSemester.hasAttribute('disabled')).toBe(false);

    const studentWithClaim = makeUser({
      role: 'student',
      nim_nip: '2301099',
      study_program_id: 1,
      study_program: studyPrograms[0],
      semester: 5,
      phone: '081234567890',
      active_pj_assignment: {
        id: 10,
        schedule_requirement_id: null,
        mata_kuliah_id: 42,
        status: 'approved',
        rejection_reason: null,
        course_code: 'RPL501',
        course_name: 'Verifikasi Perangkat Lunak',
        class_name: '5A',
        prodi: 'RPL',
        semester: '5',
        lecturer_name: null,
        lecturer_nip: null,
      },
    });

    rerender(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ProfileBiodataForm
            user={studentWithClaim}
            mode="edit"
            studyPrograms={studyPrograms}
            isLive={false}
            onSaved={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const lockedProdi = screen.getByLabelText(/Program Studi/i);
    const lockedSemester = screen.getByLabelText(/^Semester/i);
    expect(lockedProdi.hasAttribute('disabled')).toBe(true);
    expect(lockedSemester.hasAttribute('disabled')).toBe(true);
    expect(
      screen.getByText(
        'Program studi terkunci karena Anda sudah terdaftar sebagai PJ Mata Kuliah aktif.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Semester terkunci karena Anda sudah terdaftar sebagai PJ Mata Kuliah aktif.',
      ),
    ).toBeTruthy();
  });

  it('requires program studi and semester in edit mode for PJ/student accounts and omits Belum dipilih option', async () => {
    const studyPrograms = [
      {
        id: 1,
        code: 'RPL',
        name: 'Rekayasa Perangkat Lunak',
        degree: 'S1',
      },
      {
        id: 2,
        code: 'PGSD',
        name: 'Pendidikan Guru Sekolah Dasar',
        degree: 'S1',
      },
    ];
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const onDemoSubmit = vi.fn();

    const pjUserWithoutAcademic = makeUser({
      role: 'student',
      name: 'Alya Rahmadani',
      nim_nip: '2301099',
      study_program_id: null,
      study_program: null,
      semester: null,
      phone: '081234567890',
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ProfileBiodataForm
            user={pjUserWithoutAcademic}
            mode="edit"
            studyPrograms={studyPrograms}
            isLive={false}
            onSaved={() => {}}
            onDemoSubmit={onDemoSubmit}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      screen.getByText('Program Studi').closest('label')?.textContent,
    ).toContain('*');
    expect(
      screen.getByText('Semester').closest('label')?.textContent,
    ).toContain('*');

    fireEvent.click(screen.getByLabelText(/Program Studi/i));
    expect(
      await screen.findByRole('option', {
        name: 'Rekayasa Perangkat Lunak (S1)',
      }),
    ).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Belum dipilih' })).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    });

    fireEvent.click(screen.getByLabelText(/^Semester/i));
    expect(
      await screen.findByRole('option', { name: 'Semester 1' }),
    ).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Belum dipilih' })).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    });

    fireEvent.change(screen.getByLabelText(/Nomor Telepon/i), {
      target: { value: '081234567899' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Simpan Perubahan/i }));

    expect(
      await screen.findByText('Program studi wajib dipilih.'),
    ).toBeTruthy();
    expect(screen.getByText('Semester wajib dipilih.')).toBeTruthy();
    expect(onDemoSubmit).not.toHaveBeenCalled();
  });

  it('navigates from login to the SIPPP About page and back', async () => {
    renderAuthRoutes('/login');
    fireEvent.click(screen.getByRole('link', { name: 'About' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'About & Credits' }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Tentang SIPPP' })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Fitur Unggulan' }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Developer' })).toBeTruthy();
    expect(screen.getByText('Febriansyah Nugraha')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('link', { name: 'Kembali ke halaman masuk' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Login Akun UPI' }),
    ).toBeTruthy();
  });

  it('does not render Google login button or divider on LoginPage', () => {
    renderAuthRoutes('/login');
    expect(
      screen.getByRole('heading', { name: 'Login Akun UPI' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /login dengan google/i }),
    ).toBeNull();
    expect(screen.queryByRole('separator', { name: /atau/i })).toBeNull();
  });
});
