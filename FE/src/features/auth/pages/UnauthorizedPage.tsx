import { Link } from 'react-router';
import { Alert, Button, Card } from '../../../shared/ui';
import { useAuth } from '../hooks/useAuth';

export function UnauthorizedPage() {
  const auth = useAuth();
  const role = auth.data?.role;
  const homePath =
    role === 'super_admin' || role === 'sarpras'
      ? '/admin/dashboard'
      : role === 'student' || role === 'organization'
        ? '/'
        : '/login';
  const homeLabel =
    homePath === '/login' ? 'Ke halaman masuk' : 'Kembali ke beranda';

  return (
    <main style={{ maxWidth: '36rem', margin: '3rem auto', padding: '1rem' }}>
      <Card>
        <h1>Akses tidak diizinkan</h1>
        <Alert tone="warning">
          Akun Anda tidak memiliki hak untuk membuka halaman ini.
        </Alert>
        <p>Hubungi administrator jika Anda merasa seharusnya memiliki akses.</p>
        <Link to={homePath}>
          <Button>{homeLabel}</Button>
        </Link>
      </Card>
    </main>
  );
}
