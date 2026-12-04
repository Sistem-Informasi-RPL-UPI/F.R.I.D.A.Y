import { Archive, Building2, Package, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { Badge, Card } from '../../../shared/ui';
import {
  fetchRoomLoansFromApi,
  shouldUseBackendApi,
} from '../api/roomBookingApi';
import { DEMO_VERIFIED_USERS, loadLoanState } from '../data/peminjamanBarang';
import type { ItemLoanRecord } from '../data/peminjamanBarang';
import type { RoomBookingRecord } from '../data/campusBuildings';
import './RiwayatPeminjamanPage.css';

type HistoryRole = 'pj_mahasiswa' | 'organisasi_mahasiswa';

const HISTORY_ROLE_BY_PATH: Record<string, HistoryRole> = {
  '/riwayat-peminjaman/pj': 'pj_mahasiswa',
  '/riwayat-peminjaman/organisasi': 'organisasi_mahasiswa',
};

function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(parsed);
}

function getItemStatus(status: ItemLoanRecord['status']) {
  switch (status) {
    case 'menunggu':
      return { label: 'Menunggu Persetujuan', tone: 'accent' as const };
    case 'disetujui':
      return { label: 'Disetujui', tone: 'success' as const };
    case 'dikembalikan':
      return { label: 'Dikembalikan', tone: 'secondary' as const };
    case 'dibatalkan':
      return { label: 'Dibatalkan', tone: 'danger' as const };
  }
}

export function RiwayatPeminjamanPage() {
  const location = useLocation();
  const activeRole = HISTORY_ROLE_BY_PATH[location.pathname] ?? 'pj_mahasiswa';
  const [itemRecords] = useState(() => loadLoanState().records);
  const [roomRecords, setRoomRecords] = useState<RoomBookingRecord[]>([]);
  const [roomHistoryError, setRoomHistoryError] = useState(false);
  const [roomHistoryLoading, setRoomHistoryLoading] = useState(
    shouldUseBackendApi(),
  );

  useEffect(() => {
    if (!shouldUseBackendApi()) return;

    let active = true;
    fetchRoomLoansFromApi()
      .then((records) => {
        if (active) setRoomRecords(records);
      })
      .catch(() => {
        if (active) setRoomHistoryError(true);
      })
      .finally(() => {
        if (active) setRoomHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeUser = DEMO_VERIFIED_USERS[activeRole];
  const organizationName = activeUser.organizationName;
  const filteredItems = useMemo(
    () =>
      itemRecords
        .filter((record) => record.borrowerType === activeRole)
        .filter((record) =>
          activeRole === 'organisasi_mahasiswa'
            ? record.namaOrganisasi === organizationName
            : record.borrowerName === activeUser.name &&
              record.borrowerNim === activeUser.nim,
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [
      activeRole,
      activeUser.name,
      activeUser.nim,
      itemRecords,
      organizationName,
    ],
  );
  const filteredRooms = useMemo(
    () =>
      roomRecords
        .filter((record) =>
          activeRole === 'organisasi_mahasiswa' && organizationName
            ? record.organizer
                .toLocaleLowerCase('id-ID')
                .includes(organizationName.toLocaleLowerCase('id-ID'))
            : activeRole === 'pj_mahasiswa' &&
              record.organizer
                .toLocaleLowerCase('id-ID')
                .includes(activeUser.name.toLocaleLowerCase('id-ID')),
        )
        .sort((a, b) =>
          `${b.date}T${b.startTime}`.localeCompare(`${a.date}T${a.startTime}`),
        ),
    [activeRole, activeUser.name, organizationName, roomRecords],
  );

  return (
    <main className="loan-history-page">
      <header className="loan-history-header">
        <span className="loan-history-eyebrow">AKTIVITAS PEMINJAMAN</span>
        <h1>Riwayat Peminjaman</h1>
        <p>Riwayat pengajuan barang dan ruangan berdasarkan profil peminjam.</p>
      </header>

      <div className="loan-history-grid">
        <section aria-labelledby="item-history-title">
          <Card className="loan-history-card">
            <div className="loan-history-card__header">
              <div className="loan-history-card__icon loan-history-card__icon--item">
                <Package size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 id="item-history-title">Riwayat Peminjaman Barang</h2>
                <p>
                  {activeRole === 'pj_mahasiswa'
                    ? `PJ Mahasiswa · ${activeUser.prodi}`
                    : `Organisasi · ${organizationName}`}
                </p>
              </div>
              <Badge tone="primary">{filteredItems.length} pengajuan</Badge>
            </div>

            {filteredItems.length === 0 ? (
              <HistoryEmpty
                message={`Belum ada riwayat peminjaman barang untuk ${activeUser.name}.`}
              />
            ) : (
              <div className="loan-history-list">
                <div className="loan-history-table-wrap">
                  <table className="loan-history-table">
                    <thead>
                      <tr>
                        <th>No. Referensi</th>
                        <th>Barang</th>
                        <th>Jumlah</th>
                        <th>Tanggal &amp; Jam</th>
                        <th>Keperluan</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((record) => {
                        const status = getItemStatus(record.status);
                        return (
                          <tr key={record.id}>
                            <td>{record.referenceNo}</td>
                            <td>
                              <strong>{record.itemName}</strong>
                            </td>
                            <td>{record.quantity} unit</td>
                            <td>
                              {formatDate(record.tanggalPinjam)}
                              <br />
                              {record.jamMulai}–{record.jamSelesai}
                            </td>
                            <td>
                              {record.prodi ?? 'PJ Mahasiswa'}
                              {record.kelas ? ` · Kelas ${record.kelas}` : ''}
                              {record.ruangan ? ` · ${record.ruangan}` : ''}
                              {record.namaOrganisasi
                                ? `${record.namaOrganisasi} · ${record.namaKegiatan ?? ''}`
                                : ''}
                            </td>
                            <td>
                              <Badge tone={status.tone}>{status.label}</Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        </section>

        <section aria-labelledby="room-history-title">
          <Card className="loan-history-card">
            <div className="loan-history-card__header">
              <div className="loan-history-card__icon loan-history-card__icon--room">
                <Building2 size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 id="room-history-title">Riwayat Peminjaman Ruangan</h2>
                <p>
                  <Users size={14} aria-hidden="true" />{' '}
                  {activeRole === 'organisasi_mahasiswa'
                    ? `Organisasi · ${organizationName}`
                    : `PJ Mahasiswa · ${activeUser.name}`}
                </p>
              </div>
              <Badge tone="secondary">{filteredRooms.length} pengajuan</Badge>
            </div>

            {roomHistoryLoading ? (
              <HistoryEmpty message="Memuat riwayat peminjaman ruangan..." />
            ) : roomHistoryError ? (
              <HistoryEmpty message="Riwayat ruangan belum dapat dimuat. Coba buka kembali halaman ini." />
            ) : filteredRooms.length === 0 ? (
              <HistoryEmpty
                message={`Belum ada riwayat ruangan atas nama ${activeRole === 'organisasi_mahasiswa' ? organizationName : activeUser.name}.`}
              />
            ) : (
              <div className="loan-history-list">
                <div className="loan-history-table-wrap">
                  <table className="loan-history-table">
                    <thead>
                      <tr>
                        <th>No. Referensi</th>
                        <th>Ruangan</th>
                        <th>Hari &amp; Jam</th>
                        <th>Keperluan</th>
                        <th>Peserta</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRooms.map((record) => (
                        <tr key={record.id}>
                          <td>{record.id}</td>
                          <td>
                            <strong>{record.roomCode}</strong>
                            <br />
                            {record.roomName} · Gedung {record.buildingId}, Lt.{' '}
                            {record.floor}
                          </td>
                          <td>
                            {formatDate(record.date)}
                            <br />
                            {record.startTime}–{record.endTime}
                          </td>
                          <td>{record.purpose}</td>
                          <td>{record.attendeeCount} peserta</td>
                          <td>
                            <Badge
                              tone={
                                record.status === 'Disetujui'
                                  ? 'success'
                                  : record.status === 'Ditolak' ||
                                      record.status === 'Dibatalkan'
                                    ? 'danger'
                                    : 'accent'
                              }
                            >
                              {record.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        </section>
      </div>
      <p className="loan-history-note">
        <Archive size={14} aria-hidden="true" /> Riwayat ditampilkan sesuai
        profil PJ dan organisasi pada aplikasi.
      </p>
    </main>
  );
}

function HistoryEmpty({ message }: { message: string }) {
  return (
    <div className="loan-history-empty">
      <Archive size={20} aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
