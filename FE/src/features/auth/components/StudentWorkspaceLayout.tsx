import { useNavigate } from 'react-router';
import { MahasiswaLayout } from '../../../shared/ui';
import { useAuth, useLogout } from '../hooks/useAuth';

export function StudentWorkspaceLayout() {
  const auth = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();
  const roleLabel =
    auth.data?.role === 'super_admin'
      ? 'Admin Utama'
      : auth.data?.role === 'sarpras'
        ? 'Petugas Sarpras'
        : auth.data?.role === 'organization'
          ? auth.data.organization?.name
            ? `Ormawa • ${auth.data.organization.name}`
            : 'Ormawa'
          : auth.data?.role === 'student' &&
              auth.data.active_pj_assignment?.status === 'approved'
            ? 'PJ Mata Kuliah'
            : 'Mahasiswa';

  return (
    <MahasiswaLayout
      displayName={auth.data?.name ?? 'Mahasiswa'}
      roleLabel={roleLabel}
      rolePrefix={auth.data?.role === 'organization' ? 'organisasi' : 'pj'}
      onLogout={() =>
        logout.mutate(undefined, {
          onSuccess: () => navigate('/login', { replace: true }),
        })
      }
    />
  );
}
