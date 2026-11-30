import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, Card, FormField, Input } from '../../../shared/ui';
import { authQueryKey, login, type AuthUser } from '../api/authApi';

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
  if (role === 'student' || role === 'organization') {
    return !pathname.startsWith('/admin');
  }
  if (role === 'sarpras') {
    if (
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
  return true;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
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
      const from =
        typeof routeState === 'object' &&
        routeState !== null &&
        'from' in routeState
          ? routeState.from
          : null;
      const home =
        user.role === 'student' || user.role === 'organization'
          ? '/'
          : '/admin/dashboard';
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
    <main style={{ maxWidth: '28rem', margin: '3rem auto', padding: '1rem' }}>
      <Card>
        <h1>Masuk ke FRIDAY</h1>
        <p style={{ color: 'var(--color-ink-secondary)' }}>
          Sistem Informasi Akademik &amp; Peminjaman UPI Kampus Cibiru
        </p>
        {notice && !mutation.isError ? (
          <Alert tone="success" style={{ marginBottom: '1rem' }}>
            {notice}
          </Alert>
        ) : null}
        {errorMessage ? (
          <Alert tone="danger" style={{ marginBottom: '1rem' }} role="alert">
            {errorMessage}
          </Alert>
        ) : null}
        <form
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <FormField
            id="login-email"
            label="Email"
            error={form.formState.errors.email?.message}
          >
            <Input
              id="login-email"
              type="email"
              autoComplete="username"
              required
              disabled={mutation.isPending}
              aria-invalid={Boolean(form.formState.errors.email)}
              {...form.register('email')}
            />
          </FormField>
          <FormField
            id="login-password"
            label="Kata Sandi"
            error={form.formState.errors.password?.message}
          >
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              disabled={mutation.isPending}
              aria-invalid={Boolean(form.formState.errors.password)}
              {...form.register('password')}
            />
          </FormField>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Memproses…' : 'Masuk'}
          </Button>
        </form>
        <nav
          aria-label="Bantuan masuk"
          style={{ display: 'grid', gap: '0.5rem', marginTop: '1rem' }}
        >
          <Link to="/forgot-password">Lupa kata sandi?</Link>
          <Link to="/register">Daftar sebagai mahasiswa</Link>
          <Link to="/verify-email">Belum menerima email verifikasi?</Link>
        </nav>
      </Card>
    </main>
  );
}
