import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, FormField, Input } from '../../../shared/ui';
import { requestPasswordReset } from '../api/authApi';
import { AuthLayout } from '../components/AuthLayout';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const mutation = useMutation({ mutationFn: requestPasswordReset });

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
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate(email);
        }}
      >
        <FormField id="forgot-email" label="Email">
          <Input
            id="forgot-email"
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
          {mutation.isPending ? 'Mengirim…' : 'Kirim instruksi'}
        </Button>
      </form>
      <nav className="login-links" aria-label="Navigasi lupa kata sandi">
        <Link to="/login">Kembali ke halaman masuk</Link>
      </nav>
    </AuthLayout>
  );
}
