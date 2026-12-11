import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';

import { ApiError, shouldUseBackendApi } from '../../../shared/api/client';
import { Alert, Button, Card, FormField, Input } from '../../../shared/ui';
import {
  authQueryKey,
  fetchMe,
  updateProfile,
  type AuthUser,
} from '../../auth/api/authApi';
import { DEMO_ORGANISASI_USER } from '../../organisasi/api/organisasiApi';
import { DEMO_PJ_USER } from '../../pj/api/pjApi';

import './PengaturanAkunPage.css';

const pjSchema = z.object({
  phone: z.string().optional().nullable(),
});

type PjFormValues = z.infer<typeof pjSchema>;

const orgSchema = z.object({
  name: z.string().min(1, 'Nama lengkap harus diisi'),
  phone: z.string().optional().nullable(),
  organization: z.object({
    code: z.string().min(1, 'Kode organisasi harus diisi'),
    name: z.string().min(1, 'Nama organisasi harus diisi'),
    faculty: z.string().optional().nullable(),
    contact_email: z.string().email('Email tidak valid').optional().nullable(),
    contact_phone: z.string().optional().nullable(),
  }),
});

type OrgFormValues = z.infer<typeof orgSchema>;

export function PengaturanAkunPage() {
  const location = useLocation();
  const isOrganisasi = location.pathname.includes('/organisasi');
  const isLive = shouldUseBackendApi();

  // Live user query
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

  // Demo user state
  const [demoUser, setDemoUser] = useState<AuthUser | null>(() => {
    if (!isLive) {
      return isOrganisasi ? DEMO_ORGANISASI_USER : DEMO_PJ_USER;
    }
    return null;
  });

  const currentUser = isLive ? liveUser : demoUser;
  const isLoading = isLive ? isLoadingLive : false;
  const error = isLive ? liveError : null;

  const queryClient = useQueryClient();

  const updateProfileMutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authQueryKey, updatedUser);
      toast.success('Profil berhasil diperbarui');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Terjadi kesalahan');
    },
  });

  const handleUpdate = (input: Parameters<typeof updateProfile>[0]) => {
    if (isLive) {
      updateProfileMutation.mutate(input);
    } else {
      setDemoUser((prev) => {
        if (!prev) return prev;
        // Merge input into prev
        const updated: AuthUser = { ...prev };
        if (input.name !== undefined) updated.name = input.name;
        if (input.phone !== undefined) updated.phone = input.phone;
        if (input.nim_nip !== undefined) updated.nim_nip = input.nim_nip;
        if (input.organization) {
          updated.organization = {
            id: prev.organization?.id ?? 0,
            code: input.organization.code,
            name: input.organization.name,
            faculty:
              input.organization.faculty ?? prev.organization?.faculty ?? null,
            logo_url:
              input.organization.logo_url ??
              prev.organization?.logo_url ??
              null,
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
      toast.success('Profil berhasil diperbarui');
    }
  };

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
    return null; // Should not happen
  }

  return (
    <div className="pengaturan-akun-page">
      <header className="pengaturan-akun-header">
        <span className="pengaturan-akun-eyebrow">AKUN &amp; PROFIL</span>
        <h1>Pengaturan Akun</h1>
        <p>Kelola informasi akun dan profil Anda.</p>
      </header>

      {isOrganisasi ? (
        <OrgForm
          user={currentUser}
          isLive={isLive}
          isUpdating={updateProfileMutation.isPending}
          onSubmit={handleUpdate}
        />
      ) : (
        <PjForm
          user={currentUser}
          isLive={isLive}
          isUpdating={updateProfileMutation.isPending}
          onSubmit={handleUpdate}
        />
      )}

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

interface FormProps {
  user: AuthUser;
  isLive: boolean;
  isUpdating: boolean;
  onSubmit: (values: Parameters<typeof updateProfile>[0]) => void;
}

function PjForm({ user, isUpdating, onSubmit }: FormProps) {
  const form = useForm<PjFormValues>({
    resolver: zodResolver(pjSchema),
    defaultValues: {
      phone: user.phone || '',
    },
  });

  const onFormSubmit = (data: PjFormValues) => {
    onSubmit({
      name: user.name, // preserve name
      phone: data.phone || undefined,
    });
  };

  return (
    <Card className="pengaturan-akun-card">
      <div className="pengaturan-akun-card__header">
        <h2>Informasi Profil PJ</h2>
        <p>
          Data identitas akademik terhubung dengan akun kampus; Anda dapat
          memperbarui nomor telepon.
        </p>
      </div>
      <form
        onSubmit={form.handleSubmit(onFormSubmit)}
        className="pengaturan-akun-form"
      >
        <div className="form-grid">
          <FormField id="name" label="Nama Lengkap" required>
            <Input id="name" value={user.name} disabled />
          </FormField>

          <FormField id="nim" label="NIM">
            <Input id="nim" value={user.nim_nip || '-'} disabled />
          </FormField>

          <FormField id="study_program" label="Program Studi">
            <Input
              id="study_program"
              value={user.study_program?.name || '-'}
              disabled
            />
          </FormField>

          <FormField id="email" label="Email">
            <Input id="email" value={user.email} disabled />
          </FormField>

          <FormField
            id="phone"
            label="Nomor Telepon"
            error={form.formState.errors.phone?.message}
            className="full-width"
          >
            <Input
              id="phone"
              placeholder="08..."
              {...form.register('phone')}
              hasError={!!form.formState.errors.phone}
            />
          </FormField>
        </div>

        <div className="form-actions">
          <Button
            type="submit"
            variant="primary"
            disabled={isUpdating || !form.formState.isDirty}
          >
            {isUpdating ? (
              <>
                <Loader2 className="pengaturan-akun-spinner" size={16} />
                Menyimpan...
              </>
            ) : (
              'Simpan Perubahan'
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function OrgForm({ user, isUpdating, onSubmit }: FormProps) {
  const form = useForm<OrgFormValues>({
    resolver: zodResolver(orgSchema),
    defaultValues: {
      name: user.name,
      phone: user.phone || '',
      organization: {
        code: user.organization?.code || '',
        name: user.organization?.name || '',
        faculty: user.organization?.faculty || '',
        contact_email: user.organization?.contact_email || '',
        contact_phone: user.organization?.contact_phone || '',
      },
    },
  });

  const onFormSubmit = (data: OrgFormValues) => {
    onSubmit({
      name: data.name,
      phone: data.phone || undefined,
      organization: {
        code: data.organization.code,
        name: data.organization.name,
        faculty: data.organization.faculty || undefined,
        contact_email: data.organization.contact_email || undefined,
        contact_phone: data.organization.contact_phone || undefined,
      },
    });
  };

  return (
    <Card className="pengaturan-akun-card">
      <div className="pengaturan-akun-card__header">
        <h2>Informasi Penanggung Jawab</h2>
        <p>
          Kelola informasi penanggung jawab dan profil organisasi mahasiswa
          Anda.
        </p>
      </div>
      <form
        onSubmit={form.handleSubmit(onFormSubmit)}
        className="pengaturan-akun-form"
      >
        <div className="form-grid">
          <FormField
            id="name"
            label="Nama Lengkap"
            required
            error={form.formState.errors.name?.message}
          >
            <Input
              id="name"
              placeholder="Nama Anda"
              {...form.register('name')}
              hasError={!!form.formState.errors.name}
            />
          </FormField>

          <FormField id="email" label="Email">
            <Input id="email" value={user.email} disabled />
          </FormField>

          <FormField
            id="phone"
            label="Nomor Telepon"
            error={form.formState.errors.phone?.message}
            className="full-width"
          >
            <Input
              id="phone"
              placeholder="08..."
              {...form.register('phone')}
              hasError={!!form.formState.errors.phone}
            />
          </FormField>

          <div className="pengaturan-akun-section-divider">
            <h3>Informasi Organisasi</h3>
            <p>Detail identitas dan kontak resmi organisasi.</p>
          </div>

          <FormField
            id="orgCode"
            label="Kode Organisasi"
            required
            error={form.formState.errors.organization?.code?.message}
          >
            <Input
              id="orgCode"
              placeholder="Misal: ORG-HIMA-RPL"
              {...form.register('organization.code')}
              hasError={!!form.formState.errors.organization?.code}
            />
          </FormField>

          <FormField
            id="orgName"
            label="Nama Organisasi"
            required
            error={form.formState.errors.organization?.name?.message}
          >
            <Input
              id="orgName"
              placeholder="Nama organisasi"
              {...form.register('organization.name')}
              hasError={!!form.formState.errors.organization?.name}
            />
          </FormField>

          <FormField
            id="orgFaculty"
            label="Fakultas"
            error={form.formState.errors.organization?.faculty?.message}
            className="full-width"
          >
            <Input
              id="orgFaculty"
              placeholder="Fakultas (opsional)"
              {...form.register('organization.faculty')}
              hasError={!!form.formState.errors.organization?.faculty}
            />
          </FormField>

          <FormField
            id="orgContactEmail"
            label="Email Kontak"
            error={form.formState.errors.organization?.contact_email?.message}
          >
            <Input
              id="orgContactEmail"
              type="email"
              placeholder="email@example.com"
              {...form.register('organization.contact_email')}
              hasError={!!form.formState.errors.organization?.contact_email}
            />
          </FormField>

          <FormField
            id="orgContactPhone"
            label="Telepon Kontak"
            error={form.formState.errors.organization?.contact_phone?.message}
          >
            <Input
              id="orgContactPhone"
              placeholder="08..."
              {...form.register('organization.contact_phone')}
              hasError={!!form.formState.errors.organization?.contact_phone}
            />
          </FormField>
        </div>

        <div className="form-actions">
          <Button
            type="submit"
            variant="primary"
            disabled={isUpdating || !form.formState.isDirty}
          >
            {isUpdating ? (
              <>
                <Loader2 className="pengaturan-akun-spinner" size={16} />
                Menyimpan...
              </>
            ) : (
              'Simpan Perubahan'
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}
