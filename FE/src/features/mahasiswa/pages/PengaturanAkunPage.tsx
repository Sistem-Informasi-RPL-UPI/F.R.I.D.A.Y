import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { toast } from 'sonner';

import { shouldUseBackendApi } from '../../../shared/api/client';
import { Alert, Card } from '../../../shared/ui';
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

import './PengaturanAkunPage.css';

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
      <div className="pengaturan-akun-loading">
        <Loader2 className="pengaturan-akun-spinner" size={24} />
        <p>Memuat data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        Gagal memuat data profil. Silakan coba lagi.
      </Alert>
    );
  }

  if (!currentUser) {
    return null;
  }

  return (
    <div className="pengaturan-akun-page">
      <header className="pengaturan-akun-header">
        <span className="pengaturan-akun-eyebrow">AKUN &amp; PROFIL</span>
        <h1>Pengaturan Akun</h1>
        <p>Kelola biodata profil dan keamanan akun Anda.</p>
      </header>

      <Card className="pengaturan-akun-card">
        <div className="pengaturan-akun-card__header">
          <h2>
            {isOrganisasi
              ? 'Biodata Penanggung Jawab & Organisasi'
              : 'Biodata Profil Mahasiswa'}
          </h2>
          <p>Perbarui foto profil, informasi kontak, dan biodata diri Anda.</p>
        </div>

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
      </Card>

      <Card className="pengaturan-akun-security-card">
        <div className="pengaturan-akun-security-info">
          <h2>Keamanan Akun</h2>
          <p>
            Perbarui kata sandi secara berkala untuk menjaga keamanan akun Anda.
          </p>
        </div>
        <Link
          to={
            isOrganisasi ? '/organisasi/ubah-kata-sandi' : '/pj/ubah-kata-sandi'
          }
          className="pengaturan-akun-password-btn"
        >
          <KeyRound size={16} aria-hidden="true" />
          <span>Ubah Kata Sandi</span>
        </Link>
      </Card>
    </div>
  );
}
