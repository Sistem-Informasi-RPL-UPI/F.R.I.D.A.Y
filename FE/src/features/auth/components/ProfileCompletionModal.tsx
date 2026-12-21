import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  type AuthUser,
} from '../api/authApi';
import { getAccountRoleMeta } from '../data/accountRoles';
import { useLogoutDialog } from '../hooks/useLogoutDialog';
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

  const { requestLogout, dialog, isLoggingOut } = useLogoutDialog();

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
            untuk mulai menggunakan layanan SIPPP.
          </DialogDescription>
        </DialogHeader>

        <ProfileBiodataForm
          user={user}
          mode="complete"
          studyPrograms={studyPrograms}
          onSaved={handleSaved}
          onLogout={requestLogout}
          isLoggingOut={isLoggingOut}
        />
        {dialog}
      </DialogContent>
    </Dialog>
  );
}
