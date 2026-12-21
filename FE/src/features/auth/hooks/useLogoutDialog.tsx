import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ConfirmDialog } from '@/shared/components';
import { useLogout } from './useAuth';

export function useLogoutDialog(demo = false) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const logout = useLogout(demo);

  function confirmLogout() {
    if (logout.isPending) return;
    logout.mutate(undefined, {
      onSuccess: () => navigate('/login', { replace: true }),
    });
  }

  const dialog = (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!logout.isPending) setOpen(next);
      }}
      title="Keluar dari akun?"
      description="Anda perlu masuk kembali untuk mengakses akun ini."
      tone="destructive"
      confirmLabel={logout.isPending ? 'Sedang keluar...' : 'Ya, keluar'}
      isLoading={logout.isPending}
      onConfirm={confirmLogout}
    >
      {logout.isError && (
        <p role="alert" className="text-danger">
          Sesi belum dapat diakhiri. Periksa koneksi Anda lalu coba lagi.
        </p>
      )}
    </ConfirmDialog>
  );

  return {
    requestLogout: () => {
      logout.reset();
      setOpen(true);
    },
    dialog,
    isLoggingOut: logout.isPending,
  };
}
