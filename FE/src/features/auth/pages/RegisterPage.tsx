import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, KeyRound, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Badge, Button, FormField } from '../../../shared/ui';
import { registerStudent } from '../api/authApi';
import { AuthLayout } from '../components/AuthLayout';

const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email universitas wajib diisi.')
    .pipe(z.email('Masukkan alamat email universitas yang valid.')),
  token: z
    .string()
    .trim()
    .min(1, 'Token mata kuliah wajib diisi.')
    .regex(
      /^[A-HJ-NP-Z2-9]{8}$/,
      'Token harus 8 karakter huruf kapital atau angka (tanpa I, O, 0, 1).',
    ),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const [submittedEmail, setSubmittedEmail] = useState<string>('');
  const [tokenLength, setTokenLength] = useState(0);
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', token: '' },
  });

  const registration = useMutation({
    mutationFn: (values: RegisterFormValues) => registerStudent(values),
    onSuccess: (_result, variables) => {
      setSubmittedEmail(variables.email.trim());
    },
    onError: (error) => {
      if (error instanceof ApiError && error.errors) {
        if (error.errors.email?.[0]) {
          form.setError('email', { message: error.errors.email[0] });
        }
        if (error.errors.token?.[0]) {
          form.setError('token', { message: error.errors.token[0] });
        }
      }
    },
  });

  const serverErrorMessage = registration.isError
    ? registration.error instanceof ApiError
      ? registration.error.status === 429 && registration.error.retryAfter
        ? `${registration.error.message} Coba lagi dalam ${registration.error.retryAfter} detik.`
        : registration.error.message
      : 'Pendaftaran belum bisa diproses. Periksa koneksi Anda lalu coba lagi.'
    : null;

  function handleUseAnotherEmail(): void {
    registration.reset();
    setSubmittedEmail('');
    setTokenLength(0);
    form.reset({ email: '', token: '' });
    requestAnimationFrame(() => {
      form.setFocus('email');
    });
  }

  return (
    <AuthLayout
      heroTitle={
        <>
          Daftar Akun
          <br />
          Mahasiswa UPI
        </>
      }
      cardTitle="Buat akun mahasiswa"
      cardSubtitle="Pendaftaran PJ Mata Kuliah"
      footerNote={
        <p className="login-panel__note">
          Sudah punya akun? <Link to="/login">Masuk di sini</Link>
        </p>
      }
    >
      {registration.isSuccess ? (
        <div className="login-form">
          <Alert tone="success" className="login-card__alert" role="status">
            {registration.data.message}
          </Alert>

          <div className="register-sent">
            <span className="register-sent__label">Email terdaftar</span>
            <span className="register-sent__email">{submittedEmail}</span>
            {registration.data.course ? (
              <div className="register-sent__course">
                <Badge tone="success">PJ Langsung Aktif</Badge>
                <span className="register-sent__course-title">
                  <strong className="pj-mono">
                    {registration.data.course.code}
                  </strong>{' '}
                  · {registration.data.course.name} · Kelas{' '}
                  {registration.data.course.class_name}
                </span>
              </div>
            ) : null}
            <p className="register-sent__desc">
              Periksa kotak masuk atau folder spam pada email universitas Anda,
              lalu buka tautan aktivasi untuk membuat kata sandi.
            </p>
          </div>

          <div className="register-sent__actions">
            <Link
              to="/login"
              className="ds-btn ds-btn--primary ds-btn--lg ds-btn--full login-submit"
            >
              <span>Ke Halaman Masuk</span>
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              onClick={handleUseAnotherEmail}
            >
              Gunakan email lain
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="login-form"
          onSubmit={form.handleSubmit((values) => {
            registration.mutate({
              email: values.email.trim(),
              token: values.token.trim().toUpperCase(),
            });
          })}
          noValidate
        >
          {serverErrorMessage ? (
            <Alert tone="danger" className="login-card__alert" role="alert">
              {serverErrorMessage}
            </Alert>
          ) : null}

          <FormField
            id="register-email"
            label="Email universitas"
            hint="Tautan aktivasi dan pengaturan kata sandi akan dikirim ke alamat ini."
            error={form.formState.errors.email?.message}
          >
            <div className="login-input">
              <Mail
                className="login-input__icon"
                size={20}
                aria-hidden="true"
              />
              <input
                id="register-email"
                className={`login-input__control${form.formState.errors.email ? ' login-input__control--error' : ''}`}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="nama@upi.edu"
                maxLength={255}
                required
                disabled={registration.isPending}
                aria-invalid={Boolean(form.formState.errors.email)}
                {...form.register('email')}
              />
            </div>
          </FormField>

          <FormField
            id="register-token"
            label="Token mata kuliah"
            hint="8 karakter huruf kapital atau angka dari pengelola kelas (tanpa I, O, 0, 1). Satu kelas hanya dapat diklaim satu PJ."
            error={form.formState.errors.token?.message}
          >
            <div className="login-input">
              <KeyRound
                className="login-input__icon"
                size={20}
                aria-hidden="true"
              />
              <input
                id="register-token"
                className={`login-input__control register-token-input${form.formState.errors.token ? ' login-input__control--error' : ''}`}
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="A7K9M2P4"
                maxLength={8}
                required
                disabled={registration.isPending}
                aria-invalid={Boolean(form.formState.errors.token)}
                {...form.register('token', {
                  onChange: (event) => {
                    const sanitized = String(event.target.value)
                      .replace(/\s+/g, '')
                      .toUpperCase()
                      .slice(0, 8);
                    setTokenLength(sanitized.length);
                    form.setValue('token', sanitized, {
                      shouldValidate: form.formState.isSubmitted,
                    });
                  },
                })}
              />
              <span className="register-token-count" aria-live="polite">
                {tokenLength}/8
              </span>
            </div>
          </FormField>

          <Button
            type="submit"
            size="lg"
            className="login-submit"
            isLoading={registration.isPending}
          >
            <span>
              {registration.isPending
                ? 'Mengirim tautan...'
                : 'Kirim tautan aktivasi'}
            </span>
            {!registration.isPending ? (
              <ArrowRight size={20} aria-hidden="true" />
            ) : null}
          </Button>
        </form>
      )}

      <nav className="login-links" aria-label="Navigasi pendaftaran">
        <Link to="/login">Kembali ke halaman masuk</Link>
        <span className="login-links__dot" aria-hidden="true" />
        <a href="mailto:helpdesk@rpl.upi.edu">Butuh bantuan?</a>
      </nav>
    </AuthLayout>
  );
}
