import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, FormField } from '../../../shared/ui';
import { requestPasswordReset, resetPassword } from '../api/authApi';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordRequirementsHint } from '../components/PasswordRequirementsHint';
import { newPasswordSchema } from '../data/passwordValidation';

const passwordSchema = z
  .object({
    password: newPasswordSchema,
    password_confirmation: z
      .string()
      .min(1, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Konfirmasi kata sandi tidak sama.',
  });

type PasswordFormValues = z.infer<typeof passwordSchema>;

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const normalizedSearch = location.search.replace(/&amp;/gi, '&');
  const params = new URLSearchParams(normalizedSearch);
  const token = (params.get('token') ?? '').trim();
  const email = (params.get('email') ?? params.get('amp;email') ?? '').trim();
  const isIncompleteLink = !token || !email;
  const [visibleFields, setVisibleFields] = useState<{
    password: boolean;
    password_confirmation: boolean;
  }>({
    password: false,
    password_confirmation: false,
  });

  const form = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: { password: '', password_confirmation: '' },
  });
  const passwordValue = useWatch({
    control: form.control,
    name: 'password',
    defaultValue: '',
  });
  const confirmValue = useWatch({
    control: form.control,
    name: 'password_confirmation',
    defaultValue: '',
  });
  const showPasswordValidation =
    passwordValue.length > 0 ||
    Boolean(form.formState.touchedFields.password) ||
    form.formState.isSubmitted ||
    form.formState.errors.password?.type === 'server';
  const passwordError = showPasswordValidation
    ? form.formState.errors.password?.message
    : undefined;

  const showConfirmValidation =
    confirmValue.length > 0 ||
    Boolean(form.formState.touchedFields.password_confirmation) ||
    form.formState.isSubmitted ||
    form.formState.errors.password_confirmation?.type === 'server';
  const confirmError = showConfirmValidation
    ? form.formState.errors.password_confirmation?.message
    : undefined;

  const mutation = useMutation({
    mutationFn: (values: PasswordFormValues) =>
      resetPassword({ ...values, token, email }),
    onSuccess: () =>
      navigate('/login', {
        replace: true,
        state: {
          notice:
            'Kata sandi berhasil disimpan. Silakan masuk dengan email dan kata sandi baru Anda.',
        },
      }),
    onError: (error) => {
      if (error instanceof ApiError && error.errors) {
        for (const [field, messages] of Object.entries(error.errors)) {
          if (
            (field === 'password' || field === 'password_confirmation') &&
            messages[0]
          ) {
            form.setError(field, { type: 'server', message: messages[0] });
          }
        }
      }
    },
  });

  const resendMutation = useMutation({
    mutationFn: (targetEmail: string) => requestPasswordReset(targetEmail),
    onSuccess: () => {
      toast.success('Tautan baru berhasil dikirim ke email Anda.');
    },
  });

  const resetError = mutation.error instanceof ApiError ? mutation.error : null;
  const invalidLinkEmail = resetError?.errors?.email?.[0];
  const linkError = isIncompleteLink
    ? 'Tautan pengaturan ulang tidak lengkap. Minta tautan baru.'
    : (invalidLinkEmail ??
      resetError?.errors?.token?.[0] ??
      (resetError?.code === 'invalid_reset_token' ? resetError.message : null));
  const hasPasswordError = Boolean(
    resetError?.errors?.password?.[0] ||
    resetError?.errors?.password_confirmation?.[0],
  );
  const submitError =
    mutation.isError && !linkError && !hasPasswordError
      ? (resetError?.message ?? 'Kata sandi tidak dapat diatur ulang.')
      : null;

  function handleResendLink(): void {
    if (!email || invalidLinkEmail) {
      navigate('/forgot-password');
      return;
    }
    resendMutation.mutate(email);
  }

  return (
    <AuthLayout
      heroTitle={
        <>
          Atur Ulang
          <br />
          Kata Sandi
        </>
      }
      cardTitle="Atur ulang kata sandi"
      cardSubtitle="Buat kata sandi baru untuk mengaktifkan akun. Setelah masuk pertama kali, Anda akan diminta melengkapi data profil."
    >
      {linkError ? (
        <Alert tone="warning" role="alert" className="login-card__alert">
          <p className="m-0">{linkError}</p>
          <div className="mt-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              isLoading={resendMutation.isPending}
              onClick={handleResendLink}
            >
              Kirim Ulang Tautan
            </Button>
          </div>
        </Alert>
      ) : null}

      {resendMutation.isSuccess ? (
        <Alert tone="success" className="login-card__alert">
          Tautan pengaturan ulang baru telah dikirim ke <strong>{email}</strong>
          .
        </Alert>
      ) : null}

      {resendMutation.isError ? (
        <Alert tone="danger" role="alert" className="login-card__alert">
          {resendMutation.error instanceof ApiError
            ? resendMutation.error.message
            : 'Gagal mengirim ulang tautan. Silakan coba lagi.'}
        </Alert>
      ) : null}

      {submitError ? (
        <Alert tone="danger" role="alert" className="login-card__alert">
          {submitError}
        </Alert>
      ) : null}
      <form
        className="login-form"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <FormField
          id="reset-password"
          label="Kata sandi baru"
          error={passwordError}
        >
          <div className="login-input">
            <Lock className="login-input__icon" size={20} aria-hidden="true" />
            <input
              id="reset-password"
              className={`login-input__control${passwordError ? ' login-input__control--error' : ''}`}
              type={visibleFields.password ? 'text' : 'password'}
              placeholder="Masukkan kata sandi baru"
              autoComplete="new-password"
              disabled={mutation.isPending || isIncompleteLink}
              aria-invalid={Boolean(passwordError)}
              {...form.register('password')}
            />
            <button
              type="button"
              className="login-input__toggle"
              disabled={isIncompleteLink}
              onClick={() =>
                setVisibleFields((prev) => ({
                  ...prev,
                  password: !prev.password,
                }))
              }
              aria-label={
                visibleFields.password
                  ? 'Sembunyikan kata sandi baru'
                  : 'Tampilkan kata sandi baru'
              }
              aria-controls="reset-password"
              aria-pressed={visibleFields.password}
            >
              {visibleFields.password ? (
                <EyeOff size={20} aria-hidden="true" />
              ) : (
                <Eye size={20} aria-hidden="true" />
              )}
            </button>
          </div>
          <PasswordRequirementsHint
            password={passwordValue}
            showValidationState={showPasswordValidation}
          />
        </FormField>
        <FormField
          id="reset-confirmation"
          label="Konfirmasi kata sandi"
          error={confirmError}
        >
          <div className="login-input">
            <Lock className="login-input__icon" size={20} aria-hidden="true" />
            <input
              id="reset-confirmation"
              className={`login-input__control${confirmError ? ' login-input__control--error' : ''}`}
              type={visibleFields.password_confirmation ? 'text' : 'password'}
              placeholder="Konfirmasi kata sandi baru"
              autoComplete="new-password"
              disabled={mutation.isPending || isIncompleteLink}
              aria-invalid={Boolean(confirmError)}
              {...form.register('password_confirmation')}
            />
            <button
              type="button"
              className="login-input__toggle"
              disabled={isIncompleteLink}
              onClick={() =>
                setVisibleFields((prev) => ({
                  ...prev,
                  password_confirmation: !prev.password_confirmation,
                }))
              }
              aria-label={
                visibleFields.password_confirmation
                  ? 'Sembunyikan konfirmasi kata sandi'
                  : 'Tampilkan konfirmasi kata sandi'
              }
              aria-controls="reset-confirmation"
              aria-pressed={visibleFields.password_confirmation}
            >
              {visibleFields.password_confirmation ? (
                <EyeOff size={20} aria-hidden="true" />
              ) : (
                <Eye size={20} aria-hidden="true" />
              )}
            </button>
          </div>
        </FormField>
        <Button
          type="submit"
          size="lg"
          className="login-submit"
          disabled={mutation.isPending || isIncompleteLink}
        >
          {mutation.isPending ? 'Menyimpan…' : 'Simpan kata sandi baru'}
        </Button>
      </form>
      <nav className="login-links" aria-label="Navigasi atur ulang kata sandi">
        <Link to="/forgot-password">Minta tautan baru</Link>
        <span className="login-links__dot" aria-hidden="true" />
        <Link to="/login">Kembali ke halaman masuk</Link>
      </nav>
    </AuthLayout>
  );
}
