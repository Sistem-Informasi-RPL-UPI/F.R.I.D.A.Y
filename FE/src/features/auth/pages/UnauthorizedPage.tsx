import { Link } from 'react-router';
import { Alert } from '../../../shared/ui';
import { useAuth } from '../hooks/useAuth';
import { AuthLayout } from '../components/AuthLayout';

export function UnauthorizedPage() {
  const auth = useAuth();
  const role = auth.data?.role;
  const homePath =
    role === 'super_admin' || role === 'sarpras'
      ? '/admin/dashboard'
      : role === 'student' || role === 'organization'
        ? '/pj'
        : '/login';
  const homeLabel =
    homePath === '/login' ? 'Ke halaman masuk' : 'Kembali ke beranda';

  return (
    <AuthLayout
      heroTitle={
        <>
          Akses
          <br />
          Ditolak
        </>
      }
      cardTitle="Akses tidak diizinkan"
      cardSubtitle="Akun Anda tidak memiliki hak untuk membuka halaman ini."
    >
      <Alert tone="warning" className="login-card__alert">
        Hubungi administrator jika Anda merasa seharusnya memiliki akses.
      </Alert>
      <Link
        to={homePath}
        className="ds-btn ds-btn--primary ds-btn--lg login-submit"
      >
        {homeLabel}
      </Link>
    </AuthLayout>
  );
}
