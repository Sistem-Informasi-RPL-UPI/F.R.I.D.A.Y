import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation, Link } from 'react-router';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, Card, FormField, Input } from '../../../shared/ui';
import { resendVerification } from '../api/authApi';

export function EmailVerificationPage() {
  const location = useLocation();
  const routeState: unknown = location.state;
  const initialEmail =
    typeof routeState === 'object' &&
    routeState !== null &&
    'email' in routeState &&
    typeof routeState.email === 'string'
      ? routeState.email
      : '';
  const verified = new URLSearchParams(location.search).get('verified') === '1';
  const [email, setEmail] = useState(initialEmail);
  const mutation = useMutation({ mutationFn: resendVerification });

  return (
    <main style={{ maxWidth: '32rem', margin: '3rem auto', padding: '1rem' }}>
      <Card>
        <h1>Verifikasi email</h1>
        {verified ? (
          <Alert tone="success">
            Email berhasil diverifikasi. Sekarang Anda dapat masuk ke FRIDAY.
          </Alert>
        ) : (
          <>
            <p>
              Periksa kotak masuk email universitas Anda dan buka tautan
              verifikasi.
            </p>
            {mutation.isSuccess ? (
              <Alert tone="success">
                Jika akun memerlukan verifikasi, instruksi telah dikirim.
              </Alert>
            ) : null}
            {mutation.isError ? (
              <Alert tone="danger" role="alert">
                {mutation.error instanceof ApiError
                  ? mutation.error.message
                  : 'Permintaan tidak dapat dikirim.'}
              </Alert>
            ) : null}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                mutation.mutate(email);
              }}
              style={{ display: 'grid', gap: '1rem' }}
            >
              <FormField id="verify-email" label="Email universitas">
                <Input
                  id="verify-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  disabled={mutation.isPending}
                />
              </FormField>
              <Button type="submit" disabled={mutation.isPending || !email}>
                {mutation.isPending ? 'Mengirim…' : 'Kirim ulang tautan'}
              </Button>
            </form>
          </>
        )}
        <p>
          <Link to="/login">Ke halaman masuk</Link>
        </p>
      </Card>
    </main>
  );
}
