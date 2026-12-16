import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, FormField, Input } from '../../../shared/ui';
import { requestPasswordReset } from '../api/authApi';
import { AuthLayout } from '../components/AuthLayout';

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email wajib diisi.')
    .max(255, 'Email maksimal 255 karakter.')
    .pipe(z.email('Masukkan alamat email yang valid.')),
});

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordPage() {
  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });
  const mutation = useMutation({
    mutationFn: (values: ForgotPasswordValues) =>
      requestPasswordReset(values.email),
  });

  return (
    <AuthLayout
      heroTitle={
        <>
          Lupa Kata
          <br />
          Sandi?
        </>
      }
      cardTitle="Lupa kata sandi"
      cardSubtitle="Jika alamat email terdaftar, kami akan mengirim instruksi pengaturan ulang."
    >
      {mutation.isSuccess ? (
        <Alert tone="success" className="login-card__alert">
          Jika akun sesuai, instruksi pengaturan ulang telah dikirim.
        </Alert>
      ) : null}
      {mutation.isError ? (
        <Alert tone="danger" role="alert" className="login-card__alert">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : 'Permintaan tidak dapat diproses.'}
        </Alert>
      ) : null}
      <form
        className="login-form"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <FormField
          id="forgot-email"
          label="Email"
          error={form.formState.errors.email?.message}
        >
          <Input
            id="forgot-email"
            type="email"
            placeholder="Email universitas"
            autoComplete="email"
            hasError={Boolean(form.formState.errors.email)}
            disabled={mutation.isPending}
            {...form.register('email')}
          />
        </FormField>
        <Button
          type="submit"
          size="lg"
          className="login-submit"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Mengirim…' : 'Kirim instruksi'}
        </Button>
      </form>
      <nav className="login-links" aria-label="Navigasi lupa kata sandi">
        <Link to="/login">Kembali ke halaman masuk</Link>
      </nav>
    </AuthLayout>
  );
}
