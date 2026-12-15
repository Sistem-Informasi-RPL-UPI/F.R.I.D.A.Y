import { useNavigate } from 'react-router';
import { useAuth, useLogout } from '../../auth';
import { ArsipLayout } from './ArsipLayout';

/**
 * Authenticated workspace shell for Bagian Arsip Digital (`/arsip/*`).
 */
export function ArsipWorkspaceLayout() {
  const auth = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();

  const roleLabel =
    auth.data?.role === 'super_admin' || auth.data?.role === 'admin'
      ? 'Admin Utama (Mode Arsip)'
      : 'Bagian Arsip';

  return (
    <ArsipLayout
      displayName={auth.data?.name ?? 'Bagian Arsip'}
      roleLabel={roleLabel}
      avatarUrl={auth.data?.avatar_url}
      onLogout={() =>
        logout.mutate(undefined, {
          onSuccess: () => navigate('/login', { replace: true }),
        })
      }
    />
  );
}
