import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { toast } from 'sonner';

import { shouldUseBackendApi } from '../../../shared/api/client';
import {
  Alert,
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Heading,
  Separator,
  Skeleton,
  Text,
} from '../../../shared/ui';
import {
  authQueryKey,
  fetchMe,
  fetchStudyPrograms,
  ProfileBiodataForm,
  type AuthUser,
  type ProfileCompletionInput,
} from '../../auth';
import { DEMO_ORGANISASI_USER } from '../../organisasi/api/organisasiApi';
import { DEMO_PJ_USER } from '../../pj/api/pjApi';

export function PengaturanAkunPage() {
  const location = useLocation();
  const isOrganisasi = location.pathname.includes('/organisasi');
  const isLive = shouldUseBackendApi();
  const queryClient = useQueryClient();

  const {
    data: liveUser,
    isLoading: isLoadingLive,
    error: liveError,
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
      <Alert tone="danger" role="alert">
        Gagal memuat data profil. Silakan coba lagi.
      </Alert>
    );
  }

  if (!currentUser) {
    return null;
  }

  return (
    <div className="flex max-w-4xl flex-col gap-6 py-3 pb-8">
      <header className="flex flex-col gap-1.5">
        <div>
          <Badge tone="primary">Akun &amp; Profil</Badge>
        </div>
        <Heading as="h1" size="h5">
          Pengaturan Akun
        </Heading>
        <Text size="sm" tone="muted">
          Kelola biodata profil, foto akun, dan keamanan kata sandi Anda.
        </Text>
      </header>

      <Card>
        <CardHeader className="block pb-4">
          <CardTitle>
            {isOrganisasi
              ? 'Biodata Penanggung Jawab & Organisasi'
              : 'Biodata Profil Mahasiswa'}
          </CardTitle>
          <CardDescription className="mt-1">
            Perbarui foto profil, informasi kontak, dan biodata diri Anda.
          </CardDescription>
        </CardHeader>
        <Separator className="mb-6" />
        <CardContent>
          <ProfileBiodataForm
            user={currentUser}
            mode="edit"
            isLive={isLive}
            studyPrograms={studyPrograms}
            onSaved={(updatedUser) => {
              queryClient.setQueryData(authQueryKey, updatedUser);
              toast.success('Biodata profil berhasil diperbarui.');
            }}
            onDemoSubmit={handleDemoSubmit}
          />
        </CardContent>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Keamanan Akun</CardTitle>
          <CardDescription>
            Perbarui kata sandi secara berkala untuk menjaga keamanan akun Anda.
          </CardDescription>
        </div>
        <Link
          to={
            isOrganisasi ? '/organisasi/ubah-kata-sandi' : '/pj/ubah-kata-sandi'
          }
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          <KeyRound className="size-4" aria-hidden="true" />
          <span>Ubah Kata Sandi</span>
        </Link>
      </Card>
    </div>
  );
}
