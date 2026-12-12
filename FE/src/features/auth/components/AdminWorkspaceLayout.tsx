import { useNavigate } from 'react-router';
import { AdminLayout } from '../../../shared/ui';
import { useAuth, useLogout } from '../hooks/useAuth';

export function AdminWorkspaceLayout() {
  const auth = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();
  const userRole =
    auth.data?.role === 'sarpras'
      ? 'sarpras'
      : auth.data?.role === 'arsip'
        ? 'arsip'
        : 'super_admin';
  const roleLabel =
    userRole === 'sarpras'
      ? 'Petugas Sarpras'
      : userRole === 'arsip'
        ? 'Bagian Arsip'
        : 'Admin Utama';

  return (
    <AdminLayout
      displayName={auth.data?.name ?? 'Administrator'}
      roleLabel={roleLabel}
      userRole={userRole}
      avatarUrl={auth.data?.avatar_url}
      onLogout={() =>
        logout.mutate(undefined, {
          onSuccess: () => navigate('/login', { replace: true }),
        })
      }
    />
  );
}
