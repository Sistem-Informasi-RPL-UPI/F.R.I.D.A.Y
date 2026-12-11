import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { Alert, Badge, Button, FormField, Input, Separator } from '@/shared/ui';
import { ApiError } from '../../../shared/api/client';
import {
  authQueryKey,
  getDefaultHomeRoute,
  logout,
  updateProfile,
  type ProfileCompletionInput,
} from '../api/authApi';
import { AuthLayout } from '../components/AuthLayout';
import {
  getAccountRoleMeta,
  type ManagedAccountRole,
} from '../data/accountRoles';
import { useAuth } from '../hooks/useAuth';

interface CompleteProfileFormValues {
  name: string;
  phone: string;
  nim_nip: string;
  organization_code: string;
  organization_name: string;
  faculty: string;
  contact_email: string;
  contact_phone: string;
  logo_url: string;
}

const SERVER_FIELD_MAP: Record<string, keyof CompleteProfileFormValues> = {
  name: 'name',
  phone: 'phone',
  nim_nip: 'nim_nip',
  'organization.code': 'organization_code',
  'organization.name': 'organization_name',
  'organization.faculty': 'faculty',
  'organization.contact_email': 'contact_email',
  'organization.contact_phone': 'contact_phone',
  'organization.logo_url': 'logo_url',
};

function createProfileSchema(role: ManagedAccountRole) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, 'Nama lengkap wajib diisi.')
      .max(255, 'Nama maksimal 255 karakter.'),
    phone: z.string().trim().max(24, 'Nomor kontak maksimal 24 karakter.'),
    nim_nip:
      role === 'student'
        ? z
            .string()
            .trim()
            .min(1, 'NIM wajib diisi untuk akun PJ Mata Kuliah.')
            .max(32, 'NIM maksimal 32 karakter.')
        : z.string().trim().max(32, 'NIP maksimal 32 karakter.'),
    organization_code:
      role === 'organization'
        ? z
            .string()
            .trim()
            .min(1, 'Kode organisasi wajib diisi.')
            .max(64, 'Kode organisasi maksimal 64 karakter.')
        : z.string(),
    organization_name:
      role === 'organization'
        ? z
            .string()
            .trim()
            .min(1, 'Nama organisasi wajib diisi.')
            .max(255, 'Nama organisasi maksimal 255 karakter.')
        : z.string(),
    faculty: z.string().trim().max(255, 'Nama fakultas maksimal 255 karakter.'),
    contact_email: z
      .string()
      .trim()
      .max(255, 'Email kontak maksimal 255 karakter.')
      .refine((val) => val === '' || z.email().safeParse(val).success, {
        message: 'Format email kontak tidak valid.',
      }),
    contact_phone: z
      .string()
      .trim()
      .max(24, 'Telepon kontak maksimal 24 karakter.'),
    logo_url: z
      .string()
      .trim()
      .max(2048, 'URL logo maksimal 2048 karakter.')
      .refine((val) => val === '' || z.url().safeParse(val).success, {
        message: 'Format URL logo tidak valid.',
      }),
  });
}

export function CompleteProfilePage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const user = auth.data;
  const roleMeta = getAccountRoleMeta(user?.role ?? 'student');
  const normalizedRole = roleMeta.role;

  const schema = useMemo(
    () => createProfileSchema(normalizedRole),
    [normalizedRole],
  );

  const form = useForm<CompleteProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      phone: user?.phone ?? '',
      nim_nip: user?.nim_nip ?? '',
      organization_code: user?.organization?.code ?? '',
      organization_name: user?.organization?.name ?? '',
      faculty: user?.organization?.faculty ?? '',
      contact_email: user?.organization?.contact_email ?? '',
      contact_phone: user?.organization?.contact_phone ?? '',
      logo_url: user?.organization?.logo_url ?? '',
    },
  });

  const profileMutation = useMutation({
    mutationFn: (payload: ProfileCompletionInput) => updateProfile(payload),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authQueryKey, updatedUser);
      toast.success('Profil berhasil dilengkapi.');
      const targetRoute = updatedUser.active_pj_assignment
        ? '/pj/jadwal'
        : getDefaultHomeRoute(updatedUser.role);
      navigate(targetRoute, { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        if (error.errors) {
          for (const [field, messages] of Object.entries(error.errors)) {
            const targetField = SERVER_FIELD_MAP[field];
            if (targetField && messages[0]) {
              form.setError(targetField, { message: messages[0] });
            }
          }
        }
        setSubmitError(error.message);
      } else {
        setSubmitError('Profil gagal disimpan. Silakan coba lagi.');
      }
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(authQueryKey, null);
      navigate('/login', { replace: true });
    },
  });

  if (user && user.profile_completed_at !== null) {
    return (
      <Navigate
        to={
          user.active_pj_assignment
            ? '/pj/jadwal'
            : getDefaultHomeRoute(user.role)
        }
        replace
      />
    );
  }

  function handleSubmit(values: CompleteProfileFormValues): void {
    setSubmitError(null);
    const payload: ProfileCompletionInput = {
      name: values.name.trim(),
      phone: values.phone.trim() || undefined,
    };

    if (normalizedRole === 'organization') {
      payload.organization = {
        code: values.organization_code.trim(),
        name: values.organization_name.trim(),
        faculty: values.faculty.trim() || undefined,
        contact_email: values.contact_email.trim() || undefined,
        contact_phone: values.contact_phone.trim() || undefined,
        logo_url: values.logo_url.trim() || undefined,
      };
    } else {
      const trimmedNimNip = values.nim_nip.trim();
      if (trimmedNimNip !== '') {
        payload.nim_nip = trimmedNimNip;
      }
    }

    profileMutation.mutate(payload);
  }

  return (
    <AuthLayout
      heroTitle={
        <>
          Lengkapi
          <br />
          Profil Akun
        </>
      }
      cardTitle="Lengkapi Data Profil Anda"
      cardSubtitle="Sebelum masuk ke portal FRIDAY, lengkapi identitas akun Anda terlebih dahulu."
    >
      <div className="mb-4 flex flex-col gap-2 rounded-[var(--radius-sm)] border border-border bg-primary-tint px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[length:var(--text-caption-size)] font-semibold text-ink-muted">
              Email Akun
            </div>
            <div className="truncate font-mono text-[length:var(--text-body-sm-size)] font-semibold text-ink-primary">
              {user?.email}
            </div>
          </div>
          <Badge tone={roleMeta.badgeTone}>{roleMeta.label}</Badge>
        </div>
        {user?.active_pj_assignment ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
            <div className="min-w-0 text-[length:var(--text-body-sm-size)] font-semibold text-ink-primary">
              {user.active_pj_assignment.course_code ? (
                <span className="font-mono">
                  {user.active_pj_assignment.course_code} ·{' '}
                </span>
              ) : null}
              <span>
                {user.active_pj_assignment.course_name ?? 'Mata Kuliah'}
              </span>
              {user.active_pj_assignment.class_name ? (
                <span> · Kelas {user.active_pj_assignment.class_name}</span>
              ) : null}
            </div>
            <Badge tone="success">PJ Aktif</Badge>
          </div>
        ) : null}
      </div>

      {submitError ? (
        <Alert tone="danger" role="alert" className="login-card__alert">
          {submitError}
        </Alert>
      ) : null}

      <form
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(handleSubmit)}
        noValidate
      >
        <FormField
          id="complete-name"
          label={
            normalizedRole === 'organization'
              ? 'Nama Penanggung Jawab *'
              : 'Nama Lengkap *'
          }
          error={form.formState.errors.name?.message}
        >
          <Input
            id="complete-name"
            placeholder={
              normalizedRole === 'organization'
                ? 'Nama lengkap penanggung jawab akun'
                : 'Masukkan nama lengkap Anda'
            }
            hasError={Boolean(form.formState.errors.name)}
            disabled={profileMutation.isPending}
            {...form.register('name')}
          />
        </FormField>

        {normalizedRole === 'student' ? (
          <FormField
            id="complete-nim-nip"
            label="NIM *"
            error={form.formState.errors.nim_nip?.message}
          >
            <Input
              id="complete-nim-nip"
              className="font-mono"
              placeholder="Contoh: 2301024"
              hasError={Boolean(form.formState.errors.nim_nip)}
              disabled={profileMutation.isPending}
              {...form.register('nim_nip')}
            />
          </FormField>
        ) : null}

        {normalizedRole === 'sarpras' || normalizedRole === 'super_admin' ? (
          <FormField
            id="complete-nim-nip"
            label="NIP (Opsional)"
            error={form.formState.errors.nim_nip?.message}
          >
            <Input
              id="complete-nim-nip"
              className="font-mono"
              placeholder="Opsional, isi jika tersedia"
              hasError={Boolean(form.formState.errors.nim_nip)}
              disabled={profileMutation.isPending}
              {...form.register('nim_nip')}
            />
          </FormField>
        ) : null}

        <FormField
          id="complete-phone"
          label="Nomor Kontak"
          error={form.formState.errors.phone?.message}
        >
          <Input
            id="complete-phone"
            type="tel"
            placeholder="Contoh: 081234567890"
            hasError={Boolean(form.formState.errors.phone)}
            disabled={profileMutation.isPending}
            {...form.register('phone')}
          />
        </FormField>

        {normalizedRole === 'organization' ? (
          <fieldset className="m-0 flex flex-col gap-3 rounded-[var(--radius-md)] border border-border bg-surface-muted p-4">
            <legend className="px-2 font-heading text-[length:var(--text-body-sm-size)] font-bold text-ink-primary">
              Profil Organisasi
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField
                id="complete-org-code"
                label="Kode Organisasi *"
                error={form.formState.errors.organization_code?.message}
              >
                <Input
                  id="complete-org-code"
                  className="font-mono"
                  placeholder="Contoh: HIMARPL"
                  hasError={Boolean(form.formState.errors.organization_code)}
                  disabled={profileMutation.isPending}
                  {...form.register('organization_code')}
                />
              </FormField>

              <FormField
                id="complete-org-name"
                label="Nama Organisasi *"
                error={form.formState.errors.organization_name?.message}
              >
                <Input
                  id="complete-org-name"
                  placeholder="Contoh: Himpunan Mahasiswa RPL"
                  hasError={Boolean(form.formState.errors.organization_name)}
                  disabled={profileMutation.isPending}
                  {...form.register('organization_name')}
                />
              </FormField>

              <FormField
                id="complete-org-faculty"
                label="Fakultas / Kampus Daerah"
                error={form.formState.errors.faculty?.message}
              >
                <Input
                  id="complete-org-faculty"
                  placeholder="Contoh: Kampus Cibiru"
                  hasError={Boolean(form.formState.errors.faculty)}
                  disabled={profileMutation.isPending}
                  {...form.register('faculty')}
                />
              </FormField>

              <FormField
                id="complete-org-contact-email"
                label="Email Kontak"
                error={form.formState.errors.contact_email?.message}
              >
                <Input
                  id="complete-org-contact-email"
                  type="email"
                  placeholder="sekretariat@upi.edu"
                  hasError={Boolean(form.formState.errors.contact_email)}
                  disabled={profileMutation.isPending}
                  {...form.register('contact_email')}
                />
              </FormField>

              <FormField
                id="complete-org-contact-phone"
                label="Telepon Kontak"
                error={form.formState.errors.contact_phone?.message}
              >
                <Input
                  id="complete-org-contact-phone"
                  type="tel"
                  placeholder="081234567890"
                  hasError={Boolean(form.formState.errors.contact_phone)}
                  disabled={profileMutation.isPending}
                  {...form.register('contact_phone')}
                />
              </FormField>

              <FormField
                id="complete-org-logo"
                label="URL Logo"
                error={form.formState.errors.logo_url?.message}
              >
                <Input
                  id="complete-org-logo"
                  type="url"
                  placeholder="https://..."
                  hasError={Boolean(form.formState.errors.logo_url)}
                  disabled={profileMutation.isPending}
                  {...form.register('logo_url')}
                />
              </FormField>
            </div>
          </fieldset>
        ) : null}

        <Button
          type="submit"
          size="lg"
          fullWidth
          isLoading={profileMutation.isPending}
        >
          {profileMutation.isPending
            ? 'Menyimpan profil…'
            : 'Simpan & Lanjutkan ke Portal'}
        </Button>

        <Separator />

        <Button
          type="button"
          variant="ghost"
          size="sm"
          fullWidth
          disabled={logoutMutation.isPending || profileMutation.isPending}
          onClick={() => logoutMutation.mutate()}
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span>Keluar dari Akun Ini</span>
        </Button>
      </form>
    </AuthLayout>
  );
}
