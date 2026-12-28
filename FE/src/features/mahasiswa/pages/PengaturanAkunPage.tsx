import { ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';

import { Card, CardContent, Skeleton } from '../../../shared/ui';
import {
  AccountSettings,
  authQueryKey,
  fetchMe,
  fetchStudyPrograms,
} from '../../auth';

export function PengaturanAkunPage() {
  const {
    data: currentUser,
    isLoading,
    error,
    refetch: refetchProfile,
    isFetching: isFetchingProfile,
  } = useQuery({
    queryKey: authQueryKey,
    queryFn: ({ signal }) => fetchMe(signal),
    staleTime: 30_000,
  });

  const isStudentRole = currentUser?.role === 'student';

  const { data: studyPrograms = [] } = useQuery({
    queryKey: ['auth', 'study-programs'],
    queryFn: ({ signal }) => fetchStudyPrograms(signal),
    enabled: Boolean(isStudentRole),
    retry: false,
    staleTime: 300_000,
  });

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
    <AccountSettings user={currentUser} isLive studyPrograms={studyPrograms} />
  );
}
