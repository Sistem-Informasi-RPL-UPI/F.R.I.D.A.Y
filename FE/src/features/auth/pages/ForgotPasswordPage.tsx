import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, Card, FormField, Input } from '../../../shared/ui';
import { requestPasswordReset } from '../api/authApi';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const mutation = useMutation({ mutationFn: requestPasswordReset });

  return (
    <main style={{ maxWidth: '32rem', margin: '3rem auto', padding: '1rem' }}>
      <Card>
        <h1>Lupa kata sandi</h1>
        <p>
          Jika alamat email terdaftar, kami akan mengirim instruksi pengaturan
          ulang.
        </p>
        {mutation.isSuccess ? (
          <Alert tone="success">
            Jika akun sesuai, instruksi pengaturan ulang telah dikirim.
          </Alert>
        ) : null}
        {mutation.isError ? (
          <Alert tone="danger" role="alert">
            {mutation.error instanceof ApiError
              ? mutation.error.message
              : 'Permintaan tidak dapat diproses.'}
          </Alert>
        ) : null}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(email);
          }}
          style={{ display: 'grid', gap: '1rem' }}
        >
          <FormField id="forgot-email" label="Email">
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={mutation.isPending}
            />
          </FormField>
          <Button type="submit" disabled={mutation.isPending || !email}>
            {mutation.isPending ? 'Mengirim…' : 'Kirim instruksi'}
          </Button>
        </form>
        <p>
          <Link to="/login">Kembali ke halaman masuk</Link>
        </p>
      </Card>
    </main>
  );
}
