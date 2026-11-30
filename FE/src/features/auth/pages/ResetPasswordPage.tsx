import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, Card, FormField, Input } from '../../../shared/ui';
import { resetPassword } from '../api/authApi';

const passwordSchema = z
  .object({
    password: z.string().min(8, 'Kata sandi minimal 8 karakter.'),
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
  const params = new URLSearchParams(location.search);
  const token = params.get('token') ?? '';
  const email = params.get('email') ?? '';
  const form = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '', password_confirmation: '' },
  });
  const mutation = useMutation({
    mutationFn: (values: PasswordFormValues) =>
      resetPassword({ ...values, token, email }),
    onSuccess: () =>
      navigate('/login', {
        replace: true,
        state: { notice: 'Kata sandi berhasil diatur ulang.' },
      }),
  });

  return (
    <main style={{ maxWidth: '32rem', margin: '3rem auto', padding: '1rem' }}>
      <Card>
        <h1>Atur ulang kata sandi</h1>
        {!token || !email ? (
          <Alert tone="warning">
            Tautan pengaturan ulang tidak lengkap. Minta tautan baru.
          </Alert>
        ) : null}
        {mutation.isError ? (
          <Alert tone="danger" role="alert">
            {mutation.error instanceof ApiError
              ? mutation.error.message
              : 'Kata sandi tidak dapat diatur ulang.'}
          </Alert>
        ) : null}
        <form
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
          style={{ display: 'grid', gap: '1rem' }}
        >
          <FormField
            id="reset-password"
            label="Kata sandi baru"
            error={form.formState.errors.password?.message}
          >
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              disabled={mutation.isPending || !token || !email}
              {...form.register('password')}
            />
          </FormField>
          <FormField
            id="reset-confirmation"
            label="Konfirmasi kata sandi"
            error={form.formState.errors.password_confirmation?.message}
          >
            <Input
              id="reset-confirmation"
              type="password"
              autoComplete="new-password"
              disabled={mutation.isPending || !token || !email}
              {...form.register('password_confirmation')}
            />
          </FormField>
          <Button
            type="submit"
            disabled={mutation.isPending || !token || !email}
          >
            {mutation.isPending ? 'Menyimpan…' : 'Simpan kata sandi baru'}
          </Button>
        </form>
        <p>
          <Link to="/forgot-password">Minta tautan baru</Link>
        </p>
      </Card>
    </main>
  );
}
