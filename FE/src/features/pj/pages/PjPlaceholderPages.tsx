import { Building2 } from 'lucide-react';
import { Link } from 'react-router';
import { Alert, Button, Card } from '../../../shared/ui';

export function OrganisasiPlaceholderPage() {
  return (
    <div
      style={{
        maxWidth: '40rem',
        margin: 'var(--space-12) auto',
        padding: '0 var(--space-4)',
      }}
    >
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            marginBottom: 'var(--space-4)',
          }}
        >
          <Building2
            size={24}
            style={{ color: 'var(--color-primary)' }}
            aria-hidden="true"
          />
          <div>
            <h1 style={{ margin: 0, fontSize: 'var(--text-h5-size)' }}>
              Portal Organisasi / Ormawa (Fase 2)
            </h1>
          </div>
        </div>
        <Alert tone="info" style={{ marginBottom: 'var(--space-4)' }}>
          Jalur Organisasi (pengajuan peminjaman ruangan dengan SPM &amp; SIK)
          terpisah dari jalur PJ Mata Kuliah dan akan dibangun pada Fase 2.
        </Alert>
        <Link to="/login">
          <Button variant="outline" size="md">
            Ke Halaman Masuk
          </Button>
        </Link>
      </Card>
    </div>
  );
}
