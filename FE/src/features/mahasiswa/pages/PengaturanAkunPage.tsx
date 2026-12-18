import { ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation } from 'react-router';
import { toast } from 'sonner';

import { shouldUseBackendApi } from '../../../shared/api/client';
import { Card, CardContent, Skeleton } from '../../../shared/ui';
import {
  AccountSettings,
  authQueryKey,
  fetchMe,
  fetchStudyPrograms,
  type AuthUser,
  type ProfileCompletionInput,
} from '../../auth';
import { DEMO_ORGANISASI_USER } from '../../organisasi';
import { DEMO_PJ_USER } from '../../pj';

export function PengaturanAkunPage() {
  const location = useLocation();
  const isOrganisasi = location.pathname.includes('/organisasi');
  const isLive = shouldUseBackendApi();

  const {
    data: liveUser,
    isLoading: isLoadingLive,
    error: liveError,
    refetch: refetchProfile,
    isFetching: isFetchingProfile,
  } = useQuery({
    queryKey: authQueryKey,
    queryFn: ({ signal }) => fetchMe(signal),
    enabled: isLive,
    staleTime: 30_000,
  });

  const [demoUser, setDemoUser] = useState<AuthUser | null>(() => {
    if (!isLive) {
      return isOrganisasi ? DEMO_ORGANISASI_USER : DEMO_PJ_USER;
    }
    return null;
  });

  const currentUser = isLive ? liveUser : demoUser;
  const isLoading = isLive ? isLoadingLive : false;
  const error = isLive ? liveError : null;

  const isStudentRole =
    currentUser?.role === 'student' || currentUser?.role === 'pj_mata_kuliah';

  const { data: studyPrograms = [] } = useQuery({
    queryKey: ['auth', 'study-programs'],
    queryFn: ({ signal }) => fetchStudyPrograms(signal),
    enabled: isLive && Boolean(isStudentRole),
    retry: false,
    staleTime: 300_000,
  });

  function handleDemoSubmit(input: ProfileCompletionInput): void {
    setDemoUser((prev) => {
      if (!prev) return prev;
      const updated: AuthUser = { ...prev };
      if (input.name !== undefined) updated.name = input.name;
      if (input.phone !== undefined) updated.phone = input.phone;
      if (input.nim_nip !== undefined) updated.nim_nip = input.nim_nip;
      if (input.gender !== undefined) updated.gender = input.gender;
      if (input.birth_date !== undefined) updated.birth_date = input.birth_date;
      if (input.address !== undefined) updated.address = input.address;
      if (input.study_program_id !== undefined) {
        updated.study_program_id = input.study_program_id;
        updated.study_program =
          studyPrograms.find((p) => p.id === input.study_program_id) ??
          (input.study_program_id === prev.study_program?.id
            ? prev.study_program
            : null);
      }
      if (input.semester !== undefined) {
        updated.semester = input.semester;
      }
      if (input.remove_avatar) {
        updated.avatar_url = null;
      }
      if (input.organization) {
        updated.organization = {
          id: prev.organization?.id ?? 0,
          code: input.organization.code,
          name: input.organization.name,
          faculty:
            input.organization.faculty ?? prev.organization?.faculty ?? null,
          logo_url: input.remove_organization_logo
            ? null
            : (prev.organization?.logo_url ?? null),
          contact_email:
            input.organization.contact_email ??
            prev.organization?.contact_email ??
            null,
          contact_phone:
            input.organization.contact_phone ??
            prev.organization?.contact_phone ??
            null,
        };
      }
      return updated;
    });
    toast.success('Biodata profil berhasil diperbarui.');
  }

  if (isLoading) {
    return (
      <div className="flex max-w-4xl flex-col gap-6 py-3 pb-8">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Card>
          <CardContent className="flex flex-col gap-4">
            <Skeleton className="h-24 w-full" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Profil gagal dimuat"
        onRetry={() => void refetchProfile()}
        isRetrying={isFetchingProfile}
      />
    );
  }

  if (!currentUser) {
    return null;
  }

  return (
    <AccountSettings
      user={currentUser}
      isLive={isLive}
      studyPrograms={studyPrograms}
      onDemoSubmit={handleDemoSubmit}
    />
  );
}
