import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, FormField, Input } from '../../../shared/ui';
import { changePassword } from '../api/authApi';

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

const passwordFields = [
  {
    name: 'current_password',
    label: 'Kata Sandi Saat Ini',
    placeholder: 'Masukkan kata sandi saat ini',
    autoComplete: 'current-password',
  },
  {
    name: 'password',
    label: 'Kata Sandi Baru',
    placeholder: 'Masukkan kata sandi baru',
    autoComplete: 'new-password',
  },
  {
    name: 'password_confirmation',
    label: 'Konfirmasi Kata Sandi Baru',
    placeholder: 'Ulangi kata sandi baru',
    autoComplete: 'new-password',
  },
] as const;

export function ChangePasswordForm({ onCancel }: { onCancel?: () => void }) {
  const id = useId();
  const [visibleFields, setVisibleFields] = useState<
    Partial<Record<keyof ChangePasswordValues, boolean>>
  >({});
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: '',
      password: '',
      password_confirmation: '',
    },
  });
  const mutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      form.reset();
      setVisibleFields({});
    },
  });

  return (
    <div className="flex flex-col gap-4">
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
        className="flex flex-col gap-5"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <div
          className={
            onCancel
              ? 'grid items-start gap-5 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)] lg:gap-8'
              : undefined
          }
        >
          <div className="flex min-w-0 flex-col gap-4">
            {passwordFields.map(
              ({ name, label, autoComplete, placeholder }) => {
                const fieldId = `${id}-${name}`;
                const isVisible = Boolean(visibleFields[name]);
                const VisibilityIcon = isVisible ? EyeOff : Eye;
                const error = form.formState.errors[name]?.message;

                return (
                  <FormField
                    key={name}
                    id={fieldId}
                    label={label}
                    error={error}
                    required={Boolean(onCancel)}
                  >
                    <div className="relative">
                      <Input
                        id={fieldId}
                        type={isVisible ? 'text' : 'password'}
                        autoComplete={autoComplete}
                        placeholder={onCancel ? placeholder : undefined}
                        className={onCancel ? 'pr-12' : undefined}
                        hasError={Boolean(error)}
                        aria-required={onCancel ? true : undefined}
                        disabled={mutation.isPending}
                        {...form.register(name)}
                      />
                      {onCancel ? (
                        <button
                          type="button"
                          className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-sm text-ink-muted hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                          aria-label={`${isVisible ? 'Sembunyikan' : 'Tampilkan'} ${label.toLowerCase()}`}
                          aria-controls={fieldId}
                          onClick={() =>
                            setVisibleFields((fields) => ({
                              ...fields,
                              [name]: !isVisible,
                            }))
                          }
                        >
                          <VisibilityIcon
                            className="size-4"
                            aria-hidden="true"
                          />
                        </button>
                      ) : null}
                    </div>
                  </FormField>
                );
              },
            )}
          </div>

          {onCancel ? (
            <aside className="rounded-md border border-border bg-surface-muted p-4">
              <div className="mb-3.5 grid size-9 place-items-center rounded-[10px] bg-primary-soft text-primary">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </div>
              <h3 className="font-sans text-sm font-bold">
                Buat kata sandi yang kuat
              </h3>
              <p className="mt-1 text-ink-secondary">
                Kata sandi yang panjang dan unik membantu melindungi akun Anda.
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-6">
                <li>Gunakan 12 karakter atau lebih.</li>
                <li>Hindari nama dan tanggal lahir.</li>
                <li>Jangan gunakan ulang kata sandi dari akun lain.</li>
              </ul>
            </aside>
          ) : null}
        </div>

        <div
          className={
            onCancel
              ? 'flex flex-wrap justify-end gap-2.5 border-t border-border pt-5'
              : 'grid'
          }
        >
          {onCancel ? (
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={onCancel}
            >
              Batal
            </Button>
          ) : null}
          <Button
            type="submit"
            isLoading={mutation.isPending}
            disabled={mutation.isPending}
          >
            {mutation.isPending
              ? 'Menyimpan…'
              : onCancel
                ? 'Simpan Kata Sandi'
                : 'Ubah kata sandi'}
          </Button>
        </div>
      </form>
    </div>
  );
}
