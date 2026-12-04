import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, FormField, Input } from '../../../shared/ui';
import { registerStudent } from '../api/authApi';
import { AuthLayout } from '../components/AuthLayout';

const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama wajib diisi.').max(255),
    email: z.email('Masukkan alamat email yang valid.'),
    password: z.string().min(8, 'Kata sandi minimal 8 karakter.'),
    password_confirmation: z
      .string()
      .min(1, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Konfirmasi kata sandi tidak sama.',
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      password_confirmation: '',
    },
  });
  const mutation = useMutation({
    mutationFn: registerStudent,
    onSuccess: (_, values) =>
      navigate('/verify-email', { state: { email: values.email } }),
    onError: (error) => {
      if (error instanceof ApiError && error.errors) {
        for (const [field, messages] of Object.entries(error.errors)) {
          if (field in form.getValues() && messages[0]) {
            form.setError(field as keyof RegisterFormValues, {
              message: messages[0],
            });
          }
        }
      }
    },
  });

  return (
    <AuthLayout
      heroTitle={
        <>
          Buat Akun
          <br />
          Portal UPI
        </>
      }
      cardTitle="Registrasi mahasiswa"
      cardSubtitle="Gunakan alamat email dari domain universitas yang telah diizinkan."
    >
      {mutation.isError ? (
        <Alert tone="danger" role="alert" className="login-card__alert">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : 'Registrasi tidak dapat diproses.'}
        </Alert>
      ) : null}
      <form
        className="login-form"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <FormField
          id="register-name"
          label="Nama"
          error={form.formState.errors.name?.message}
        >
          <Input
            id="register-name"
            placeholder="Nama lengkap"
            autoComplete="name"
            required
            disabled={mutation.isPending}
            {...form.register('name')}
          />
        </FormField>
        <FormField
          id="register-email"
          label="Email universitas"
          error={form.formState.errors.email?.message}
        >
          <Input
            id="register-email"
            type="email"
            placeholder="Email universitas"
            autoComplete="email"
            required
            disabled={mutation.isPending}
            {...form.register('email')}
          />
        </FormField>
        <FormField
          id="register-password"
          label="Kata sandi"
          error={form.formState.errors.password?.message}
        >
          <Input
            id="register-password"
            type="password"
            placeholder="Kata sandi (min. 8 karakter)"
            autoComplete="new-password"
            required
            disabled={mutation.isPending}
            {...form.register('password')}
          />
        </FormField>
        <FormField
          id="register-confirmation"
          label="Konfirmasi kata sandi"
          error={form.formState.errors.password_confirmation?.message}
        >
          <Input
            id="register-confirmation"
            type="password"
            placeholder="Konfirmasi kata sandi"
            autoComplete="new-password"
            required
            disabled={mutation.isPending}
            {...form.register('password_confirmation')}
          />
        </FormField>
        <Button
          type="submit"
          size="lg"
          className="login-submit"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Mendaftarkan…' : 'Daftar'}
        </Button>
      </form>
      <nav className="login-links" aria-label="Navigasi pendaftaran">
        <Link to="/login">Kembali ke halaman masuk</Link>
      </nav>
    </AuthLayout>
  );
}
