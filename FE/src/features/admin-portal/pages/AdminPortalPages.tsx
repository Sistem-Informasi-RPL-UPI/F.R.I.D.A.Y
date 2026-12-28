import { useQuery } from '@tanstack/react-query';
import { EmptyState, ErrorState } from '@/shared/components';
import { fetchNotifications } from '../../pj';
import { useAuth } from '../../auth';
import { useJadwalCourses, useJadwalDosen } from '../../../shared/jadwal';
import { Badge, Card } from '../../../shared/ui';

import { SuperAdminDashboard } from './SuperAdminDashboard';
import { SarprasDashboard } from './SarprasDashboard';
export function AdminDashboardPage() {
  const auth = useAuth();
  const role = auth.data?.role;
  const displayName = auth.data?.name ?? 'Petugas Sarpras';

  if (role === 'sarpras') {
    return <SarprasDashboard displayName={displayName} />;
  }

  return <SuperAdminDashboard />;
}

export function AdminRiwayatLayananPage() {
  const { dosenList } = useJadwalDosen();
  const { readyCourses, scheduledCourses } = useJadwalCourses();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <Badge tone="primary">Arsip &amp; Audit Layanan</Badge>
        <p
          style={{
            color: 'var(--color-ink-secondary)',
            marginTop: '0.45rem',
            marginBottom: 0,
          }}
        >
          Rekap seluruh aktivitas persetujuan peminjaman fasilitas mahasiswa
          serta riwayat publikasi jadwal perkuliahan.
        </p>
      </header>

      <Card>
        <h6>Ringkasan Semester Aktif</h6>
        <p style={{ margin: 0, color: 'var(--color-ink-secondary)' }}>
          Total Dosen Terdaftar: <strong>{dosenList.length} Dosen</strong> •
          Total Mata Kuliah Antrean: <strong>{readyCourses.length} MK</strong> •
          Terjadwal di Matriks: <strong>{scheduledCourses.length} MK</strong>
        </p>
      </Card>
    </div>
  );
}

export function AdminNotifikasiPage() {
  const { data: user } = useAuth();
  const notifications = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: fetchNotifications,
    enabled: Boolean(user),
  });
  return (
    <section>
      <h2>Pusat Notifikasi Admin</h2>
      {notifications.isPending ? (
        <p role="status">Memuat notifikasi…</p>
      ) : notifications.isError ? (
        <ErrorState
          title="Notifikasi gagal dimuat"
          onRetry={() => void notifications.refetch()}
        />
      ) : notifications.data.length === 0 ? (
        <EmptyState title="Belum ada notifikasi" />
      ) : (
        notifications.data.map((note) => (
          <Card key={note.id}>
            {!note.read_at && <Badge tone="accent">Baru</Badge>}
            <strong>
              {note.data.title ?? note.data.message ?? 'Pembaruan layanan'}
            </strong>
            {note.data.title && note.data.message && <p>{note.data.message}</p>}
            {note.created_at && (
              <p>
                <time dateTime={note.created_at}>
                  {new Date(note.created_at).toLocaleString('id-ID')}
                </time>
              </p>
            )}
          </Card>
        ))
      )}
    </section>
  );
}
