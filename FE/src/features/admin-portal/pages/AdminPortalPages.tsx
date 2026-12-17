import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth';
import {
  useJadwalCourses,
  useJadwalRooms,
  useJadwalDosen,
} from '../../../shared/jadwal';
import { Badge, Button, Card } from '../../../shared/ui';

import { SuperAdminDashboard } from './SuperAdminDashboard';
import { SarprasDashboard } from './SarprasDashboard';
import { ArsipDashboard } from './ArsipDashboard';

export { ArsipDashboard };

export function AdminDashboardPage() {
  const auth = useAuth();
  const role = auth.data?.role;
  const displayName =
    auth.data?.name ??
    (role === 'sarpras'
      ? 'Petugas Sarpras'
      : role === 'arsip'
        ? 'Bagian Arsip'
        : 'Admin Akademik');

  if (role === 'arsip') {
    return <ArsipDashboard displayName={displayName} />;
  }

  if (role === 'sarpras') {
    return <SarprasDashboard displayName={displayName} />;
  }

  return <SuperAdminDashboard />;
}

export function AdminPeminjamanRuanganPage() {
  const { scheduledCourses } = useJadwalCourses();
  const { rooms } = useJadwalRooms();
  const [roomRequests, setRoomRequests] = useState([
    {
      id: 'RPL/RNG/2025/014',
      mahasiswa: 'Alya Rahmadani (2201024)',
      roomKode: 'E2.005',
      roomLabel: 'LABKOM RPL',
      hari: 'JUMAT',
      jam: '13:00 - 15:30',
      keperluan: 'Praktikum Mandiri & UAT Proyek RPL',
      status: 'Menunggu Persetujuan',
    },
    {
      id: 'RPL/RNG/2025/015',
      mahasiswa: 'Himpunan Mahasiswa RPL',
      roomKode: 'F1.001',
      roomLabel: 'SMART CLASS',
      hari: 'SABTU',
      jam: '08:40 - 12:00',
      keperluan: 'Sidang Pleno & Sharing Session Alumni',
      status: 'Disetujui',
    },
  ]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <Badge tone="primary">
            Terintegrasi Portal Mahasiswa &amp; 37 Ruangan Jadwal
          </Badge>
          <h4 style={{ marginTop: '0.35rem', marginBottom: '0.25rem' }}>
            Kelola Peminjaman Ruangan &amp; Laboratorium
          </h4>
          <p style={{ color: 'var(--color-ink-secondary)', margin: 0 }}>
            Tinjau pengajuan peminjaman dari mahasiswa dengan pemeriksaan
            otomatis terhadap jadwal perkuliahan di{' '}
            <strong>{rooms.length} ruangan</strong> ({scheduledCourses.length}{' '}
            MK terjadwal).
          </p>
        </div>

        <Link to="/admin/jadwal/matriks">
          <Button variant="outline" size="sm">
            Cek Matriks 37 Ruangan →
          </Button>
        </Link>
      </header>

      <Card>
        <div className="ds-table-wrap">
          <table className="ds-table">
            <thead>
              <tr>
                <th>No. Referensi</th>
                <th>Peminjam</th>
                <th>Ruangan</th>
                <th>Hari &amp; Jam</th>
                <th>Keperluan</th>
                <th>Cek Bentrok Kuliah</th>
                <th>Status</th>
                <th>Aksi Admin</th>
              </tr>
            </thead>
            <tbody>
              {roomRequests.map((req) => (
                <tr key={req.id}>
                  <td>
                    <strong>{req.id}</strong>
                  </td>
                  <td>{req.mahasiswa}</td>
                  <td>
                    <strong>{req.roomKode}</strong> ({req.roomLabel})
                  </td>
                  <td>
                    {req.hari} • {req.jam}
                  </td>
                  <td>{req.keperluan}</td>
                  <td>
                    <Badge tone="success">Bebas Bentrok Kuliah</Badge>
                  </td>
                  <td>
                    <Badge
                      tone={
                        req.status === 'Disetujui'
                          ? 'success'
                          : req.status === 'Menunggu Persetujuan'
                            ? 'accent'
                            : 'danger'
                      }
                    >
                      {req.status}
                    </Badge>
                  </td>
                  <td>
                    {req.status === 'Menunggu Persetujuan' ? (
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            setRoomRequests((prev) =>
                              prev.map((x) =>
                                x.id === req.id
                                  ? { ...x, status: 'Disetujui' }
                                  : x,
                              ),
                            )
                          }
                        >
                          Setujui
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            setRoomRequests((prev) =>
                              prev.map((x) =>
                                x.id === req.id
                                  ? { ...x, status: 'Ditolak' }
                                  : x,
                              ),
                            )
                          }
                        >
                          Tolak
                        </Button>
                      </div>
                    ) : (
                      <span>Terverifikasi</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function AdminRiwayatLayananPage() {
  const { dosenList } = useJadwalDosen();
  const { readyCourses, scheduledCourses } = useJadwalCourses();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <Badge tone="primary">Arsip &amp; Audit Layanan</Badge>
        <h4 style={{ marginTop: '0.35rem', marginBottom: '0.25rem' }}>
          Riwayat Peminjaman &amp; Penyusunan Jadwal
        </h4>
        <p style={{ color: 'var(--color-ink-secondary)', margin: 0 }}>
          Rekap seluruh aktivitas persetujuan peminjaman fasilitas mahasiswa
          serta riwayat publikasi jadwal perkuliahan.
        </p>
      </header>

      <Card>
        <h6>Ringkasan Semester Aktif (2023/2024)</h6>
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
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <Badge tone="primary">Pusat Notifikasi Admin</Badge>
        <h4 style={{ marginTop: '0.35rem', marginBottom: '0.25rem' }}>
          Notifikasi &amp; Log Aktivitas Sistem
        </h4>
        <p style={{ color: 'var(--color-ink-secondary)', margin: 0 }}>
          Log sinkronisasi jadwal perkuliahan dan notifikasi pengajuan baru dari
          Portal Mahasiswa.
        </p>
      </header>

      <Card>
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
        >
          <div>
            <Badge tone="accent">Baru</Badge>{' '}
            <strong>Alya Rahmadani (2201024)</strong> mengajukan peminjaman
            ruangan <strong>E2.005 — LABKOM RPL</strong>.
          </div>
          <div>
            <Badge tone="primary">Jadwal</Badge> Konfigurasi jam perkuliahan
            aktif pada rentang <strong>07:00 – 17:00 (Pos 1–11)</strong>.
          </div>
        </div>
      </Card>
    </div>
  );
}
