import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, Card, FormField, Input } from '../../../shared/ui';
import { getDefaultHomeRoute, changePassword } from '../api/authApi';
import { useAuth } from '../hooks/useAuth';

const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Masukkan kata sandi saat ini.'),
    password: z.string().min(8, 'Kata sandi minimal 8 karakter.'),
    password_confirmation: z
      .string()
      .min(1, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Konfirmasi kata sandi tidak sama.',
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function ChangePasswordPage() {
  const auth = useAuth();
  const backPath = auth.data ? getDefaultHomeRoute(auth.data.role) : '/pj';
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: '',
      password: '',
      password_confirmation: '',
    },
  });
  const mutation = useMutation({ mutationFn: changePassword });

  return (
    <main style={{ maxWidth: '32rem', margin: '3rem auto', padding: '1rem' }}>
      <Card>
        <h1>Ubah kata sandi</h1>
        {mutation.isSuccess ? (
          <Alert tone="success">Kata sandi berhasil diperbarui.</Alert>
        ) : null}
        {mutation.isError ? (
          <Alert tone="danger" role="alert">
            {mutation.error instanceof ApiError
              ? mutation.error.message
              : 'Kata sandi tidak dapat diperbarui.'}
          </Alert>
        ) : null}
        <form
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
          style={{ display: 'grid', gap: '1rem' }}
        >
          <FormField
            id="current-password"
            label="Kata sandi saat ini"
            error={form.formState.errors.current_password?.message}
          >
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              disabled={mutation.isPending}
              {...form.register('current_password')}
            />
          </FormField>
          <FormField
            id="new-password"
            label="Kata sandi baru"
            error={form.formState.errors.password?.message}
          >
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              disabled={mutation.isPending}
              {...form.register('password')}
            />
          </FormField>
          <FormField
            id="new-password-confirmation"
            label="Konfirmasi kata sandi"
            error={form.formState.errors.password_confirmation?.message}
          >
            <Input
              id="new-password-confirmation"
              type="password"
              autoComplete="new-password"
              disabled={mutation.isPending}
              {...form.register('password_confirmation')}
            />
          </FormField>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Menyimpan…' : 'Ubah kata sandi'}
          </Button>
        </form>
        <p>
          <Link to={backPath}>Kembali</Link>
        </p>
      </Card>
    </main>
  );
}
