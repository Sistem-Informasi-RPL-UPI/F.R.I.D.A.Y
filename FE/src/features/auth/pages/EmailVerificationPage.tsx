import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, FormField, Input } from '../../../shared/ui';
import { resendVerification } from '../api/authApi';
import { AuthLayout } from '../components/AuthLayout';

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
    <AuthLayout
      heroTitle={
        <>
          Verifikasi
          <br />
          Email
        </>
      }
      cardTitle="Verifikasi email"
      cardSubtitle="Periksa kotak masuk email universitas Anda dan buka tautan verifikasi."
    >
      {verified ? (
        <Alert tone="success" className="login-card__alert">
          Email berhasil diverifikasi. Sekarang Anda dapat masuk ke Portal UPI.
        </Alert>
      ) : (
        <>
          {mutation.isSuccess ? (
            <Alert tone="success" className="login-card__alert">
              Jika akun memerlukan verifikasi, instruksi telah dikirim.
            </Alert>
          ) : null}
          {mutation.isError ? (
            <Alert tone="danger" role="alert" className="login-card__alert">
              {mutation.error instanceof ApiError
                ? mutation.error.message
                : 'Permintaan tidak dapat dikirim.'}
            </Alert>
          ) : null}
          <form
            className="login-form"
            onSubmit={(event) => {
              event.preventDefault();
              mutation.mutate(email);
            }}
          >
            <FormField id="verify-email" label="Email universitas">
              <Input
                id="verify-email"
                type="email"
                placeholder="Email universitas"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={mutation.isPending}
              />
            </FormField>
            <Button
              type="submit"
              size="lg"
              className="login-submit"
              disabled={mutation.isPending || !email}
            >
              {mutation.isPending ? 'Mengirim…' : 'Kirim ulang tautan'}
            </Button>
          </form>
        </>
      )}
      <nav className="login-links" aria-label="Navigasi verifikasi email">
        <Link to="/login">Ke halaman masuk</Link>
        <span className="login-links__dot" aria-hidden="true" />
        <Link to="/register">Daftar akun</Link>
      </nav>
    </AuthLayout>
  );
}
