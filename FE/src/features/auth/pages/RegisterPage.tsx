import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, FormField } from '../../../shared/ui';
import { registerStudent } from '../api/authApi';
import { AuthLayout } from '../components/AuthLayout';

const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email universitas wajib diisi.')
    .pipe(z.email('Masukkan alamat email universitas yang valid.')),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const [submittedEmail, setSubmittedEmail] = useState<string>('');
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '' },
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
    form.reset({ email: '' });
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
      cardSubtitle="Cukup daftarkan email universitas Anda"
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
            <p className="register-sent__desc">
              Periksa kotak masuk atau folder spam pada email universitas Anda,
              lalu buka tautan aktivasi untuk membuat kata sandi. Token mata
              kuliah PJ dapat dimasukkan nanti di halaman{' '}
              <strong>Jadwal Kelas Saya</strong>.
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
