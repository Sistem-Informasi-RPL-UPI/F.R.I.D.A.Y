import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Info, Lock, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button } from '../../../shared/ui';
import {
  authQueryKey,
  getDefaultHomeRoute,
  login,
  type AuthUser,
} from '../api/authApi';

const loginSchema = z.object({
  email: z.email('Masukkan alamat email yang valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function isLocalPath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//')
  );
}

const SUPER_ADMIN_ONLY_PREFIXES = [
  '/admin/users',
  '/admin/dosen',
  '/admin/integrator',
  '/admin/jadwal',
  '/admin/daftar-mata-kuliah',
  '/admin/pengaturan',
];

function isPathAllowedForRole(path: string, role: AuthUser['role']): boolean {
  const pathname = path.split(/[?#]/, 1)[0] ?? '/';
  if (pathname === '/') {
    return false;
  }
  if (role === 'student' || role === 'pj_mata_kuliah') {
    return (
      !pathname.startsWith('/admin') && !pathname.startsWith('/organisasi')
    );
  }
  if (role === 'organization' || role === 'organisasi') {
    return !pathname.startsWith('/admin') && !pathname.startsWith('/pj');
  }
  if (role === 'arsip') {
    return pathname.startsWith('/arsip');
  }
  if (
    role === 'sarpras' &&
    SUPER_ADMIN_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return false;
  }
  return (
    pathname.startsWith('/admin') ||
    pathname === '/dashboard' ||
    pathname === '/facilities' ||
    pathname === '/loans' ||
    pathname === '/scheduling' ||
    pathname === '/mind-mapping'
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const routeState: unknown = location.state;
  const notice =
    typeof routeState === 'object' &&
    routeState !== null &&
    'notice' in routeState &&
    typeof routeState.notice === 'string'
      ? routeState.notice
      : null;
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const mutation = useMutation({
    mutationFn: (values: LoginFormValues) =>
      login(values.email, values.password),
    onSuccess: (user) => {
      queryClient.setQueryData(authQueryKey, user);
      void queryClient.invalidateQueries({ queryKey: ['pj'] });
      const from =
        typeof routeState === 'object' &&
        routeState !== null &&
        'from' in routeState
          ? routeState.from
          : null;
      const home = getDefaultHomeRoute(user.role);
      const target =
        isLocalPath(from) && isPathAllowedForRole(from, user.role)
          ? from
          : home;
      navigate(target, { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.errors) {
        for (const [field, messages] of Object.entries(error.errors)) {
          if ((field === 'email' || field === 'password') && messages[0]) {
            form.setError(field, { message: messages[0] });
          }
        }
      }
    },
  });

  const errorMessage = mutation.isError
    ? mutation.error instanceof ApiError
      ? mutation.error.status === 429 && mutation.error.retryAfter
        ? `${mutation.error.message} Coba lagi dalam ${mutation.error.retryAfter} detik.`
        : mutation.error.message
      : 'Tidak dapat terhubung ke server API.'
    : null;

  return (
    <main className="login-shell">
      <div className="login-shell__scrim" aria-hidden="true" />

      <section className="login-hero" aria-labelledby="login-hero-title">
        <header className="login-brand">
          <img
            className="login-brand__logo"
            src="/images/upi-cibiru-logo.png"
            alt="Universitas Pendidikan Indonesia Kampus Cibiru"
          />
        </header>

        <div className="login-hero__content">
          <h1 className="login-hero__title" id="login-hero-title">
            Selamat Datang
            <br />
            di SIPPP
          </h1>
          <p className="login-hero__subtitle">
            Sistem Informasi Pemetaan Perpindahan dan Peminjaman
            <br />
            Universitas Pendidikan Indonesia Kampus Cibiru
          </p>
        </div>

        <p className="login-hero__footer">
          <Info size={18} aria-hidden="true" />
          <span>Mendidik &bull; Menginspirasi &bull; Berkontribusi</span>
        </p>
      </section>

      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-card">
          <div className="login-card__logo">
            <img
              src="/images/Logo%20SIPPP%20(biru).png"
              alt="Logo SIPPP - Sistem Informasi Pemetaan Perpindahan dan Peminjaman"
            />
          </div>

          <h2 className="login-card__title" id="login-title">
            Login Akun UPI
          </h2>
          <p className="login-card__subtitle">
            Masuk ke SIPPP untuk mengakses layanan pemetaan perpindahan jadwal
            dan peminjaman.
          </p>

          {notice && !mutation.isError ? (
            <Alert tone="success" className="login-card__alert">
              {notice}
            </Alert>
          ) : null}
          {errorMessage ? (
            <Alert
              tone="danger"
              className="login-card__alert"
              role="alert"
              style={{ marginBottom: '1rem' }}
            >
              {errorMessage}
            </Alert>
          ) : null}

          <form
            className="login-form"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
            noValidate
          >
            <div className="login-field">
              <label className="login-field__label" htmlFor="login-email">
                Email
              </label>
              <div className="login-input">
                <Mail
                  className="login-input__icon"
                  size={20}
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  className={`login-input__control${form.formState.errors.email ? ' login-input__control--error' : ''}`}
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  placeholder="NIM / Username"
                  required
                  disabled={mutation.isPending}
                  aria-invalid={Boolean(form.formState.errors.email)}
                  aria-describedby={
                    form.formState.errors.email
                      ? 'login-email-error'
                      : undefined
                  }
                  {...form.register('email')}
                />
              </div>
              {form.formState.errors.email ? (
                <span
                  className="login-field__error"
                  id="login-email-error"
                  role="alert"
                >
                  {form.formState.errors.email.message}
                </span>
              ) : null}
            </div>

            <div className="login-field">
              <label className="login-field__label" htmlFor="login-password">
                Kata Sandi
              </label>
              <div className="login-input">
                <Lock
                  className="login-input__icon"
                  size={20}
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  className={`login-input__control${form.formState.errors.password ? ' login-input__control--error' : ''}`}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Password"
                  required
                  disabled={mutation.isPending}
                  aria-invalid={Boolean(form.formState.errors.password)}
                  aria-describedby={
                    form.formState.errors.password
                      ? 'login-password-error'
                      : undefined
                  }
                  {...form.register('password')}
                />
                <button
                  type="button"
                  className="login-input__toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                  aria-controls="login-password"
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff size={20} aria-hidden="true" />
                  ) : (
                    <Eye size={20} aria-hidden="true" />
                  )}
                </button>
              </div>
              {form.formState.errors.password ? (
                <span
                  className="login-field__error"
                  id="login-password-error"
                  role="alert"
                >
                  {form.formState.errors.password.message}
                </span>
              ) : null}
            </div>

            <Button
              type="submit"
              size="lg"
              className="login-submit"
              disabled={mutation.isPending}
            >
              <span>{mutation.isPending ? 'Memproses…' : 'Masuk'}</span>
            </Button>
          </form>

          <nav className="login-links" aria-label="Bantuan masuk">
            <Link to="/forgot-password">Lupa Password?</Link>
            <span className="login-links__dot" aria-hidden="true" />
            <a href="mailto:helpdesk@rpl.upi.edu">Butuh Bantuan?</a>
          </nav>
        </div>

        <p className="login-panel__note">
          PJ Mata Kuliah baru?{' '}
          <Link to="/register">Daftar dengan email universitas</Link>
        </p>
      </section>
    </main>
  );
}
