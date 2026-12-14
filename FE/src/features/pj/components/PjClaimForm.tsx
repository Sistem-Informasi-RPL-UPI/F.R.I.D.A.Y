import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Info, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, Card, FormField, Input } from '../../../shared/ui';
import { AUTH_ME_QUERY_KEY } from '../../auth';
import { claimPjWithToken, PJ_QUERY_KEYS } from '../api/pjApi';

const claimTokenSchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, 'Token mata kuliah wajib diisi.')
    .regex(
      /^[A-HJ-NP-Z2-9]{8}$/,
      'Token harus 8 karakter huruf kapital atau angka (tanpa I, O, 0, 1).',
    ),
});

type ClaimTokenFormValues = z.infer<typeof claimTokenSchema>;

export interface PjClaimFormProps {
  mode?: 'initial' | 'add';
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function PjClaimForm({
  mode = 'initial',
  onSuccess,
  onCancel,
}: PjClaimFormProps = {}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [tokenLength, setTokenLength] = useState(0);

  const form = useForm<ClaimTokenFormValues>({
    resolver: zodResolver(claimTokenSchema),
    defaultValues: { token: '' },
  });

  const claim = useMutation({
    mutationFn: (token: string) => claimPjWithToken(token),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: PJ_QUERY_KEYS.assignment }),
        queryClient.invalidateQueries({ queryKey: PJ_QUERY_KEYS.mySchedules }),
        queryClient.invalidateQueries({
          queryKey: ['pj', 'claimed-course-schedule'],
        }),
      ]);
      form.reset({ token: '' });
      setTokenLength(0);
      toast.success(
        mode === 'add'
          ? 'Mata kuliah PJ berhasil ditambahkan.'
          : 'Penugasan PJ aktif berhasil diaktifkan.',
      );
      if (onSuccess) {
        onSuccess();
      } else {
        navigate('/pj/jadwal', { replace: true });
      }
    },
    onError: (error) => {
      if (error instanceof ApiError && error.errors?.token?.[0]) {
        form.setError('token', { message: error.errors.token[0] });
      }
    },
  });

  const serverErrorMessage = claim.isError
    ? claim.error instanceof ApiError
      ? claim.error.status === 429 && claim.error.retryAfter
        ? `${claim.error.message} Coba lagi dalam ${claim.error.retryAfter} detik.`
        : claim.error.message
      : 'Token belum bisa diproses. Periksa koneksi Anda lalu coba lagi.'
    : null;

  return (
    <Card className="pj-claim-card">
      <div className="pj-claim-card__body">
        <div className="pj-claim-card__header">
          <div className="pj-claim-card__icon" aria-hidden="true">
            <KeyRound size={22} strokeWidth={2} />
          </div>
          <div>
            <h2 className="pj-claim-card__title">
              {mode === 'add'
                ? 'Tambah Mata Kuliah PJ'
                : 'Aktifkan Penugasan PJ Mata Kuliah'}
            </h2>
            <p className="pj-claim-card__subtitle">
              Masukkan Token Mata Kuliah 8 karakter untuk langsung menjadi PJ
              aktif kelas tersebut tanpa menunggu persetujuan admin.
            </p>
          </div>
        </div>

        <div className="pj-claim-card__note">
          <Info size={16} strokeWidth={2} aria-hidden="true" />
          <span>
            Satu kelas hanya dapat diklaim oleh satu PJ. Jika jadwal belum
            tersedia di Data Mata Kuliah, status PJ aktif tetap tercatat.
          </span>
        </div>

        <form
          className="pj-claim-card__form"
          onSubmit={form.handleSubmit((values) => {
            claim.mutate(values.token.trim().toUpperCase());
          })}
          noValidate
        >
          {serverErrorMessage ? (
            <Alert tone="danger" role="alert">
              {serverErrorMessage}
            </Alert>
          ) : null}

          <FormField
            id="pj-course-token"
            label="Token Mata Kuliah"
            hint="8 karakter huruf kapital atau angka dari pengelola kelas (tanpa I, O, 0, 1)."
            error={form.formState.errors.token?.message}
          >
            <div className="pj-claim-token-wrap">
              <Input
                id="pj-course-token"
                className="pj-claim-token-input"
                autoComplete="off"
                spellCheck={false}
                maxLength={8}
                placeholder="Contoh: A7K9M2P4"
                hasError={Boolean(form.formState.errors.token)}
                disabled={claim.isPending}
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
              <span className="pj-claim-token-count" aria-live="polite">
                {tokenLength}/8 karakter
              </span>
            </div>
          </FormField>

          <div
            style={{
              display: 'flex',
              gap: 'var(--space-2)',
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <Button
              type="submit"
              size="md"
              className="pj-claim-submit"
              isLoading={claim.isPending}
            >
              {claim.isPending
                ? 'Memverifikasi token...'
                : mode === 'add'
                  ? 'Tambah Mata Kuliah'
                  : 'Aktifkan PJ Kelas'}
            </Button>
            {onCancel ? (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={onCancel}
                disabled={claim.isPending}
              >
                Batal
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </Card>
  );
}
