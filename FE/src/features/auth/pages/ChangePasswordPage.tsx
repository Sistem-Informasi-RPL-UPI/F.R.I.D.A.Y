import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import {
  Alert,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Separator,
} from '../../../shared/ui';
import { changePassword, getDefaultHomeRoute } from '../api/authApi';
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
    <main className="mx-auto max-w-lg px-4 py-8">
      <Card>
        <CardHeader className="block pb-4">
          <CardTitle>Ubah Kata Sandi</CardTitle>
          <CardDescription className="mt-1">
            Gunakan kata sandi minimal 8 karakter yang sulit ditebak.
          </CardDescription>
        </CardHeader>

        <Separator className="mb-6" />

        <CardContent className="flex flex-col gap-4">
          {mutation.isSuccess ? (
            <Alert tone="success" role="status">
              Kata sandi berhasil diperbarui.
            </Alert>
          ) : null}
          {mutation.isError ? (
            <Alert tone="danger" role="alert">
              {mutation.error instanceof ApiError
                ? mutation.error.message
                : 'Kata sandi tidak dapat diperbarui.'}
            </Alert>
          ) : null}

          <form
            className="flex flex-col gap-4"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
            noValidate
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
                hasError={Boolean(form.formState.errors.current_password)}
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
                hasError={Boolean(form.formState.errors.password)}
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
                hasError={Boolean(form.formState.errors.password_confirmation)}
                disabled={mutation.isPending}
                {...form.register('password_confirmation')}
              />
            </FormField>

            <Button type="submit" isLoading={mutation.isPending}>
              {mutation.isPending ? 'Menyimpan…' : 'Ubah kata sandi'}
            </Button>
          </form>
        </CardContent>

        <Separator className="mt-6" />

        <CardFooter className="pt-4">
          <Link
            to={backPath}
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Kembali</span>
          </Link>
        </CardFooter>
      </Card>
    </main>
  );
}
