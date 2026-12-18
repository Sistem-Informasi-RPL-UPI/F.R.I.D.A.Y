import { House, LogIn, ShieldAlert } from 'lucide-react';
import { useContext } from 'react';
import { Link } from 'react-router';
import { PageFallback } from '../../../shared/components';
import { buttonVariants } from '../../../shared/ui';
import { getDefaultHomeRoute, type UserRole } from '../api/authApi';
import { useAuth } from '../hooks/useAuth';
import { ProfileGateActiveContext } from '../components/ProfileGateContext';

export function UnauthorizedPage() {
  const auth = useAuth();
  return <AccessDeniedState role={auth.data?.role} />;
}

export function AccessDeniedState({
  role = null,
  allowSwitch = false,
}: {
  role?: UserRole;
  allowSwitch?: boolean;
}) {
  const embedded = useContext(ProfileGateActiveContext);
  const homePath = getDefaultHomeRoute(role);
  const needsLogin = homePath === '/login';
  const Icon = needsLogin ? LogIn : House;

  return (
    <PageFallback
      embedded={embedded}
      icon={ShieldAlert}
      title="Akses tidak diizinkan"
      description="Halaman ini hanya tersedia untuk akun tertentu. Hubungi administrator jika Anda memerlukan akses."
    >
      <Link to={homePath} className={buttonVariants()}>
        <Icon size={18} aria-hidden="true" />
        {needsLogin ? 'Ke halaman masuk' : 'Kembali ke beranda'}
      </Link>
      {allowSwitch && !needsLogin && (
        <Link to="/login" className={buttonVariants({ variant: 'outline' })}>
          Ganti akun
        </Link>
      )}
    </PageFallback>
  );
}
