import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui';
import { shouldUseBackendApi } from '../../../shared/api/client';
import {
  authQueryKey,
  fetchStudyPrograms,
  logout,
  type AuthUser,
} from '../api/authApi';
import { getAccountRoleMeta } from '../data/accountRoles';
import { ProfileBiodataForm } from './ProfileBiodataForm';

export interface ProfileCompletionModalProps {
  user: AuthUser;
}

export function ProfileCompletionModal({ user }: ProfileCompletionModalProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const normalizedRole = getAccountRoleMeta(user.role ?? 'student').role;

  const { data: studyPrograms = [] } = useQuery({
    queryKey: ['auth', 'study-programs'],
    queryFn: ({ signal }) => fetchStudyPrograms(signal),
    enabled: normalizedRole === 'student' && shouldUseBackendApi(),
    retry: false,
    staleTime: 300_000,
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(authQueryKey, null);
      navigate('/login', { replace: true });
    },
    onError: () => {
      toast.error(
        'Sesi di server belum dapat diakhiri. Periksa koneksi lalu coba lagi.',
      );
    },
  });

  function handleSaved(updatedUser: AuthUser): void {
    queryClient.setQueryData(authQueryKey, updatedUser);
    toast.success('Biodata profil berhasil disimpan.');

    if (
      updatedUser.active_pj_assignment &&
      (location.pathname === '/' ||
        location.pathname === '/pj' ||
        location.pathname === '/pj/')
    ) {
      navigate('/pj/jadwal', { replace: true });
    }
  }

  return (
    <Dialog
      open={true}
      modal={true}
      disablePointerDismissal={true}
      onOpenChange={() => {}}
    >
      <DialogContent showCloseButton={false} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Lengkapi Biodata Profil</DialogTitle>
          <DialogDescription>
            Biodata Anda belum lengkap. Lengkapi data profil terlebih dahulu
            untuk mulai menggunakan layanan FRIDAY.
          </DialogDescription>
        </DialogHeader>

        <ProfileBiodataForm
          user={user}
          mode="complete"
          studyPrograms={studyPrograms}
          onSaved={handleSaved}
          onLogout={() => logoutMutation.mutate()}
          isLoggingOut={logoutMutation.isPending}
        />
      </DialogContent>
    </Dialog>
  );
}
