import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Check, Loader2, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  ApiError,
  apiRequest,
  ensureCsrfCookie,
} from '../../../shared/api/client';
import { Alert, Button, FormField, Input } from '../../../shared/ui';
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

function createInviteSchema(role: ManagedAccountRole | null) {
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
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedRole, setSelectedRole] = useState<ManagedAccountRole | null>(
    null,
  );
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
    setStep(1);
    setSelectedRole(null);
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

  const selectedMeta = selectedRole ? getAccountRoleMeta(selectedRole) : null;

  function handleSelectRole(role: ManagedAccountRole): void {
    setSelectedRole(role);
    setSubmitError(null);
    form.clearErrors();
  }

  function handleGoToStep(targetStep: 1 | 2): void {
    if (targetStep === 1) {
      setStep(1);
      setSubmitError(null);
      form.clearErrors();
      return;
    }
    if (targetStep === 2 && selectedRole) {
      setStep(2);
      setSubmitError(null);
    }
  }

  function handleSubmitForm(values: InviteFormValues): void {
    if (!selectedRole) return;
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

  const transitionDuration = prefersReducedMotion ? 0 : 0.2;

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="acc-dialog-overlay" />
        <Dialog.Content className="acc-dialog-content">
          <div className="acc-dialog-header">
            <div>
              <Dialog.Title className="acc-dialog-title">
                Undang Akun Baru
              </Dialog.Title>
              <Dialog.Description className="acc-dialog-desc">
                Pilih jenis akun terlebih dahulu, lalu lengkapi data yang
                diperlukan.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="acc-dialog-close"
                aria-label="Tutup dialog"
                disabled={createAccount.isPending}
              >
                <X size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <nav className="acc-stepper" aria-label="Tahapan undangan akun">
            <button
              type="button"
              className={clsx(
                'acc-stepper__btn',
                step === 1 && 'acc-stepper__btn--active',
                step > 1 && 'acc-stepper__btn--completed',
              )}
              aria-current={step === 1 ? 'step' : undefined}
              onClick={() => handleGoToStep(1)}
              disabled={createAccount.isPending}
            >
              <span className="acc-stepper__num">
                {step > 1 ? (
                  <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  '1'
                )}
              </span>
              <span className="acc-stepper__text">
                <span className="acc-stepper__label">Pilih Jenis Akun</span>
                <span className="acc-stepper__sub">
                  {selectedMeta ? selectedMeta.shortLabel : 'Belum dipilih'}
                </span>
              </span>
            </button>

            <button
              type="button"
              className={clsx(
                'acc-stepper__btn',
                step === 2 && 'acc-stepper__btn--active',
              )}
              aria-current={step === 2 ? 'step' : undefined}
              onClick={() => handleGoToStep(2)}
              disabled={!selectedRole || createAccount.isPending}
            >
              <span className="acc-stepper__num">2</span>
              <span className="acc-stepper__text">
                <span className="acc-stepper__label">Isi Data Akun</span>
                <span className="acc-stepper__sub">
                  {selectedMeta
                    ? `Form ${selectedMeta.shortLabel}`
                    : 'Menunggu langkah 1'}
                </span>
              </span>
            </button>
          </nav>

          {step === 1 ? (
            <motion.div
              key="invite-step-1"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: transitionDuration }}
              className="acc-form"
            >
              <div
                className="acc-role-grid"
                role="group"
                aria-label="Pilihan jenis akun"
              >
                {ACCOUNT_ROLE_OPTIONS.map((option) => {
                  const Icon = option.Icon;
                  const isSelected = selectedRole === option.role;
                  return (
                    <button
                      key={option.role}
                      type="button"
                      className={clsx(
                        'acc-role-card',
                        isSelected && 'acc-role-card--selected',
                      )}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectRole(option.role)}
                    >
                      <div className="acc-role-card__top">
                        <span className="acc-role-card__icon">
                          <Icon
                            size={18}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </span>
                        <span
                          className="acc-role-card__check"
                          aria-hidden="true"
                        >
                          <Check size={14} strokeWidth={2.5} />
                        </span>
                      </div>
                      <span className="acc-role-card__title">
                        {option.label}
                      </span>
                      <span className="acc-role-card__desc">
                        {option.description}
                      </span>
                      <span className="acc-role-card__req">
                        {option.requirement}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="acc-dialog-footer">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={!selectedRole}
                  onClick={() => handleGoToStep(2)}
                >
                  Lanjut isi data
                </Button>
              </div>
            </motion.div>
          ) : selectedMeta ? (
            <motion.form
              key={`invite-step-2-${selectedMeta.role}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: transitionDuration }}
              className="acc-form"
              onSubmit={form.handleSubmit(handleSubmitForm)}
              noValidate
            >
              <div className="acc-selected-banner">
                <div className="acc-selected-banner__info">
                  <span className="acc-selected-banner__icon">
                    <selectedMeta.Icon
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </span>
                  <div>
                    <span className="acc-selected-banner__label">
                      Jenis akun terpilih
                    </span>
                    <span className="acc-selected-banner__name">
                      {selectedMeta.label}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleGoToStep(1)}
                  disabled={createAccount.isPending}
                >
                  Ganti Jenis Akun
                </Button>
              </div>

              {submitError ? (
                <Alert tone="danger" role="alert">
                  {submitError}
                </Alert>
              ) : null}

              <div className="acc-form__grid">
                <div className="acc-form__full">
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

                <div className="acc-form__full">
                  <FormField
                    id="invite-email"
                    label="Email *"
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
                    {selectedRole === 'student' && activeDomains.length > 0 ? (
                      <span className="acc-field-hint">
                        Domain universitas aktif: {activeDomains.join(', ')}
                      </span>
                    ) : null}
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
                      className="acc-input-mono"
                      placeholder="Contoh: 2301024"
                      hasError={Boolean(form.formState.errors.nim_nip)}
                      disabled={createAccount.isPending}
                      {...form.register('nim_nip')}
                    />
                  </FormField>
                ) : null}

                {selectedRole === 'sarpras' ||
                selectedRole === 'super_admin' ? (
                  <FormField
                    id="invite-nim-nip"
                    label="NIP (Opsional)"
                    error={form.formState.errors.nim_nip?.message}
                  >
                    <Input
                      id="invite-nim-nip"
                      className="acc-input-mono"
                      placeholder="Opsional, isi jika tersedia"
                      hasError={Boolean(form.formState.errors.nim_nip)}
                      disabled={createAccount.isPending}
                      {...form.register('nim_nip')}
                    />
                  </FormField>
                ) : null}

                <div
                  className={clsx(
                    selectedRole === 'organization' && 'acc-form__full',
                  )}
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
                <fieldset className="acc-fieldset">
                  <legend className="acc-fieldset__legend">
                    Profil Organisasi
                  </legend>
                  <div className="acc-form__grid">
                    <FormField
                      id="invite-org-code"
                      label="Kode Organisasi *"
                      error={form.formState.errors.organization_code?.message}
                    >
                      <Input
                        id="invite-org-code"
                        className="acc-input-mono"
                        placeholder="Contoh: HIMARPL"
                        hasError={Boolean(
                          form.formState.errors.organization_code,
                        )}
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
                        hasError={Boolean(
                          form.formState.errors.organization_name,
                        )}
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
                </fieldset>
              ) : null}

              <p className="acc-invite-note">
                Tautan atur kata sandi akan dikirim ke email tujuan untuk
                mengaktifkan akun.
              </p>

              <div className="acc-dialog-footer">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleGoToStep(1)}
                  disabled={createAccount.isPending}
                >
                  Kembali
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={createAccount.isPending}
                >
                  {createAccount.isPending ? (
                    <Loader2
                      size={16}
                      className="acc-spin"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>
                    {createAccount.isPending
                      ? 'Mengirim undangan…'
                      : 'Kirim Undangan'}
                  </span>
                </Button>
              </div>
            </motion.form>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
