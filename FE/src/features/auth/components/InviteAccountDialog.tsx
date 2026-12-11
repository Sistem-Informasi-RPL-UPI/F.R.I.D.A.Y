import { zodResolver } from '@hookform/resolvers/zod';
import { motion, useReducedMotion } from 'motion/react';
import { useMutation } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  ApiError,
  apiRequest,
  ensureCsrfCookie,
} from '../../../shared/api/client';
import {
  Alert,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Text,
} from '@/shared/ui';
import type { AccountInput } from '../api/authApi';
import {
  ACCOUNT_ROLE_OPTIONS,
  getAccountRoleMeta,
  type ManagedAccountRole,
} from '../data/accountRoles';

export interface InviteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeDomains: readonly string[];
  onCreated: () => Promise<void> | void;
}

interface InviteFormValues {
  name: string;
  email: string;
  phone: string;
  nim_nip: string;
  organization_code: string;
  organization_name: string;
  faculty: string;
  contact_email: string;
  contact_phone: string;
  logo_url: string;
}

const DEFAULT_VALUES: InviteFormValues = {
  name: '',
  email: '',
  phone: '',
  nim_nip: '',
  organization_code: '',
  organization_name: '',
  faculty: '',
  contact_email: '',
  contact_phone: '',
  logo_url: '',
};

const SERVER_FIELD_MAP: Record<string, keyof InviteFormValues> = {
  name: 'name',
  email: 'email',
  phone: 'phone',
  nim_nip: 'nim_nip',
  'organization.code': 'organization_code',
  'organization.name': 'organization_name',
  'organization.faculty': 'faculty',
  'organization.contact_email': 'contact_email',
  'organization.contact_phone': 'contact_phone',
  'organization.logo_url': 'logo_url',
};

function createInviteSchema(role: ManagedAccountRole) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, 'Nama lengkap wajib diisi.')
      .max(255, 'Nama maksimal 255 karakter.'),
    email: z
      .string()
      .trim()
      .min(1, 'Email wajib diisi.')
      .max(255, 'Email maksimal 255 karakter.')
      .refine((val) => z.email().safeParse(val).success, {
        message: 'Masukkan alamat email yang valid.',
      }),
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

export function InviteAccountDialog({
  open,
  onOpenChange,
  activeDomains,
  onCreated,
}: InviteAccountDialogProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedRole, setSelectedRole] =
    useState<ManagedAccountRole>('student');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const schema = useMemo(
    () => createInviteSchema(selectedRole),
    [selectedRole],
  );
  const form = useForm<InviteFormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  function resetDialogState(): void {
    setSelectedRole('student');
    setSubmitError(null);
    form.reset(DEFAULT_VALUES);
  }

  function handleOpenChange(nextOpen: boolean): void {
    if (createAccount.isPending) {
      return;
    }
    if (!nextOpen) {
      resetDialogState();
    }
    onOpenChange(nextOpen);
  }

  const createAccount = useMutation({
    mutationFn: async (input: AccountInput) => {
      await ensureCsrfCookie();
      return apiRequest('/api/v1/auth/users', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    onSuccess: async () => {
      await onCreated();
      toast.success('Undangan akun berhasil dikirim.');
      resetDialogState();
      onOpenChange(false);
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
        setSubmitError('Undangan akun tidak dapat dikirim. Coba lagi nanti.');
      }
    },
  });

  const selectedMeta = getAccountRoleMeta(selectedRole);

  function handleSelectRole(role: ManagedAccountRole): void {
    setSelectedRole(role);
    setSubmitError(null);
    form.clearErrors();
  }

  function handleSubmitForm(values: InviteFormValues): void {
    setSubmitError(null);

    const payload: AccountInput = {
      name: values.name.trim(),
      email: values.email.trim(),
      role: selectedRole,
      phone: values.phone.trim() || undefined,
    };

    if (selectedRole === 'organization') {
      payload.organization = {
        code: values.organization_code.trim(),
        name: values.organization_name.trim(),
        faculty: values.faculty.trim() || undefined,
        logo_url: values.logo_url.trim() || undefined,
        contact_email: values.contact_email.trim() || undefined,
        contact_phone: values.contact_phone.trim() || undefined,
      };
    } else {
      const trimmedNimNip = values.nim_nip.trim();
      if (trimmedNimNip !== '') {
        payload.nim_nip = trimmedNimNip;
      }
    }

    createAccount.mutate(payload);
  }

  const transitionDuration = prefersReducedMotion ? 0 : 0.18;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-2xl"
        showCloseButton={!createAccount.isPending}
      >
        <DialogHeader>
          <DialogTitle>Undang Akun Baru</DialogTitle>
          <DialogDescription>
            Pilih jenis akun dan lengkapi data untuk mengirim tautan aktivasi.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit(handleSubmitForm)}
          noValidate
        >
          <div className="flex flex-col gap-2.5">
            <FormField id="invite-role" label="Jenis Akun *">
              <Select
                value={selectedRole}
                onValueChange={(value) => {
                  if (value) {
                    handleSelectRole(value as ManagedAccountRole);
                  }
                }}
                disabled={createAccount.isPending}
              >
                <SelectTrigger id="invite-role" aria-label="Jenis Akun">
                  <SelectValue placeholder="Pilih jenis akun">
                    {(value: ManagedAccountRole | null) =>
                      value
                        ? getAccountRoleMeta(value).label
                        : 'Pilih jenis akun'
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_ROLE_OPTIONS.map((option) => {
                    const RoleIcon = option.Icon;
                    return (
                      <SelectItem key={option.role} value={option.role}>
                        <span className="inline-flex items-center gap-2">
                          <RoleIcon
                            className="size-4 text-primary"
                            aria-hidden="true"
                          />
                          <span>{option.label}</span>
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </FormField>

            <div className="flex items-start gap-3 rounded-[var(--radius-sm)] border border-border bg-primary-tint px-3.5 py-2.5">
              <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-primary text-ink-inverse">
                <selectedMeta.Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <Text size="sm" className="font-medium text-ink-primary">
                  {selectedMeta.description}
                </Text>
                <Text
                  size="sm"
                  className="mt-0.5 text-[length:var(--text-caption-size)] font-semibold text-primary"
                >
                  {selectedMeta.requirement}
                </Text>
              </div>
            </div>
          </div>

          <Separator />

          {submitError ? (
            <Alert tone="danger" role="alert">
              {submitError}
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FormField
                id="invite-name"
                label="Nama Lengkap *"
                error={form.formState.errors.name?.message}
              >
                <Input
                  id="invite-name"
                  placeholder={
                    selectedRole === 'organization'
                      ? 'Nama penanggung jawab akun'
                      : 'Masukkan nama lengkap'
                  }
                  hasError={Boolean(form.formState.errors.name)}
                  disabled={createAccount.isPending}
                  {...form.register('name')}
                />
              </FormField>
            </div>

            <div className="sm:col-span-2">
              <FormField
                id="invite-email"
                label="Email *"
                hint={
                  selectedRole === 'student' && activeDomains.length > 0
                    ? `Domain universitas aktif: ${activeDomains.join(', ')}`
                    : undefined
                }
                error={form.formState.errors.email?.message}
              >
                <Input
                  id="invite-email"
                  type="email"
                  placeholder={
                    selectedRole === 'student'
                      ? 'nama@upi.edu'
                      : 'email@upi.edu'
                  }
                  hasError={Boolean(form.formState.errors.email)}
                  disabled={createAccount.isPending}
                  {...form.register('email')}
                />
              </FormField>
            </div>

            {selectedRole === 'student' ? (
              <FormField
                id="invite-nim-nip"
                label="NIM *"
                error={form.formState.errors.nim_nip?.message}
              >
                <Input
                  id="invite-nim-nip"
                  className="font-mono"
                  placeholder="Contoh: 2301024"
                  hasError={Boolean(form.formState.errors.nim_nip)}
                  disabled={createAccount.isPending}
                  {...form.register('nim_nip')}
                />
              </FormField>
            ) : null}

            {selectedRole === 'sarpras' || selectedRole === 'super_admin' ? (
              <FormField
                id="invite-nim-nip"
                label="NIP (Opsional)"
                error={form.formState.errors.nim_nip?.message}
              >
                <Input
                  id="invite-nim-nip"
                  className="font-mono"
                  placeholder="Opsional, isi jika tersedia"
                  hasError={Boolean(form.formState.errors.nim_nip)}
                  disabled={createAccount.isPending}
                  {...form.register('nim_nip')}
                />
              </FormField>
            ) : null}

            <div
              className={
                selectedRole === 'organization' ? 'sm:col-span-2' : undefined
              }
            >
              <FormField
                id="invite-phone"
                label="Nomor Kontak"
                error={form.formState.errors.phone?.message}
              >
                <Input
                  id="invite-phone"
                  type="tel"
                  placeholder="Contoh: 081234567890"
                  hasError={Boolean(form.formState.errors.phone)}
                  disabled={createAccount.isPending}
                  {...form.register('phone')}
                />
              </FormField>
            </div>
          </div>

          {selectedRole === 'organization' ? (
            <motion.fieldset
              key="invite-org-fieldset"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: transitionDuration }}
              className="m-0 flex flex-col gap-4 rounded-[var(--radius-md)] border border-border bg-surface-muted p-4"
            >
              <legend className="px-2 font-heading text-[length:var(--text-body-sm-size)] font-bold text-ink-primary">
                Profil Organisasi
              </legend>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  id="invite-org-code"
                  label="Kode Organisasi *"
                  error={form.formState.errors.organization_code?.message}
                >
                  <Input
                    id="invite-org-code"
                    className="font-mono"
                    placeholder="Contoh: HIMARPL"
                    hasError={Boolean(form.formState.errors.organization_code)}
                    disabled={createAccount.isPending}
                    {...form.register('organization_code')}
                  />
                </FormField>

                <FormField
                  id="invite-org-name"
                  label="Nama Organisasi *"
                  error={form.formState.errors.organization_name?.message}
                >
                  <Input
                    id="invite-org-name"
                    placeholder="Contoh: Himpunan Mahasiswa RPL"
                    hasError={Boolean(form.formState.errors.organization_name)}
                    disabled={createAccount.isPending}
                    {...form.register('organization_name')}
                  />
                </FormField>

                <FormField
                  id="invite-org-faculty"
                  label="Fakultas / Kampus Daerah"
                  error={form.formState.errors.faculty?.message}
                >
                  <Input
                    id="invite-org-faculty"
                    placeholder="Contoh: Kampus Cibiru"
                    hasError={Boolean(form.formState.errors.faculty)}
                    disabled={createAccount.isPending}
                    {...form.register('faculty')}
                  />
                </FormField>

                <FormField
                  id="invite-org-contact-email"
                  label="Email Kontak"
                  error={form.formState.errors.contact_email?.message}
                >
                  <Input
                    id="invite-org-contact-email"
                    type="email"
                    placeholder="sekretariat@upi.edu"
                    hasError={Boolean(form.formState.errors.contact_email)}
                    disabled={createAccount.isPending}
                    {...form.register('contact_email')}
                  />
                </FormField>

                <FormField
                  id="invite-org-contact-phone"
                  label="Telepon Kontak"
                  error={form.formState.errors.contact_phone?.message}
                >
                  <Input
                    id="invite-org-contact-phone"
                    type="tel"
                    placeholder="081234567890"
                    hasError={Boolean(form.formState.errors.contact_phone)}
                    disabled={createAccount.isPending}
                    {...form.register('contact_phone')}
                  />
                </FormField>

                <FormField
                  id="invite-org-logo"
                  label="URL Logo"
                  error={form.formState.errors.logo_url?.message}
                >
                  <Input
                    id="invite-org-logo"
                    type="url"
                    placeholder="https://..."
                    hasError={Boolean(form.formState.errors.logo_url)}
                    disabled={createAccount.isPending}
                    {...form.register('logo_url')}
                  />
                </FormField>
              </div>
            </motion.fieldset>
          ) : null}

          <Alert
            tone="info"
            className="py-3 text-[length:var(--text-body-sm-size)]"
          >
            Tautan atur kata sandi akan dikirim ke email tujuan untuk
            mengaktifkan akun.
          </Alert>

          <DialogFooter className="border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={createAccount.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createAccount.isPending}
            >
              {createAccount.isPending
                ? 'Mengirim undangan…'
                : 'Kirim Undangan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
