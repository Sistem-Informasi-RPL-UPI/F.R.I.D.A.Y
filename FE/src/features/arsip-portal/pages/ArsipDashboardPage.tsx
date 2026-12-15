import { ArsipDashboard } from '../../admin-portal';
import { useAuth } from '../../auth';

/**
 * Dedicated dashboard page for Bagian Arsip (`/arsip/dashboard`).
 */
export function ArsipDashboardPage() {
  const auth = useAuth();
  const displayName = auth.data?.name ?? 'Bagian Arsip';

  return (
    <ArsipDashboard
      displayName={displayName}
      loansBasePath="/arsip/peminjaman-ruangan"
    />
  );
}
