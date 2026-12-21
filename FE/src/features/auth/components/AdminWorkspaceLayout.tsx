import { useLogoutDialog } from '../hooks/useLogoutDialog';
import { AdminLayout } from '../../../shared/ui';
import { useAuth } from '../hooks/useAuth';

export function AdminWorkspaceLayout() {
  const auth = useAuth();
  const { requestLogout, dialog } = useLogoutDialog();
  const userRole =
    auth.data?.role === 'sarpras'
      ? 'sarpras'
      : auth.data?.role === 'akademik'
        ? 'akademik'
        : 'super_admin';
  const roleLabel =
    userRole === 'sarpras'
      ? 'Petugas Sarpras'
      : userRole === 'akademik'
        ? 'Akademik'
        : 'Admin Utama';

  return (
    <>
      <AdminLayout
        displayName={auth.data?.name ?? 'Administrator'}
        roleLabel={roleLabel}
        userRole={userRole}
        avatarUrl={auth.data?.avatar_url}
        onLogout={requestLogout}
      />
      {dialog}
    </>
  );
}
