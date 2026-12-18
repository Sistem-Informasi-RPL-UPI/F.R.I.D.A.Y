import { Archive, Building2, Package, Users } from 'lucide-react';
import { EmptyState, ErrorState } from '@/shared/components';
import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { Badge, Card } from '../../../shared/ui';
import {
  fetchRoomLoansFromApi,
  shouldUseBackendApi,
} from '../api/roomBookingApi';
import {
  DEMO_VERIFIED_USERS,
  loadLoanState,
} from '@/shared/item-loans/demoData';
import type { ItemLoanRecord } from '@/shared/item-loans/demoData';
import type { RoomBookingRecord } from '../api/roomBookingApi';
import './RiwayatPeminjamanPage.css';

type HistoryRole = 'pj_mahasiswa' | 'organisasi_mahasiswa';

const HISTORY_PAGE_SIZE = 5;

const HISTORY_ROLE_BY_PATH: Record<string, HistoryRole> = {
  '/pj/riwayat-peminjaman': 'pj_mahasiswa',
  '/organisasi/riwayat-peminjaman': 'organisasi_mahasiswa',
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
    case 'ditolak':
      return { label: 'Ditolak', tone: 'danger' as const };
    case 'dikembalikan':
      return { label: 'Dikembalikan', tone: 'secondary' as const };
    case 'dibatalkan':
      return { label: 'Dibatalkan', tone: 'danger' as const };
  }
}

export function RiwayatPeminjamanPage() {
  const location = useLocation();
  const activeRole = HISTORY_ROLE_BY_PATH[location.pathname] ?? 'pj_mahasiswa';
  const isOrganisasi = activeRole === 'organisasi_mahasiswa';
  const [itemRecords] = useState(() => loadLoanState().records);
  const [roomRecords, setRoomRecords] = useState<RoomBookingRecord[]>([]);
  const [roomHistoryError, setRoomHistoryError] = useState(false);
  const [roomHistoryAttempt, setRoomHistoryAttempt] = useState(0);
  const [roomHistoryLoading, setRoomHistoryLoading] = useState(
    shouldUseBackendApi(),
  );
  const [itemPage, setItemPage] = useState(1);
  const [roomPage, setRoomPage] = useState(1);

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
  }, [roomHistoryAttempt]);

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
  const itemPageCount = Math.ceil(filteredItems.length / HISTORY_PAGE_SIZE);
  const visibleItems = filteredItems.slice(
    (itemPage - 1) * HISTORY_PAGE_SIZE,
    itemPage * HISTORY_PAGE_SIZE,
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
  const roomPageCount = Math.ceil(filteredRooms.length / HISTORY_PAGE_SIZE);
  const visibleRooms = filteredRooms.slice(
    (roomPage - 1) * HISTORY_PAGE_SIZE,
    roomPage * HISTORY_PAGE_SIZE,
  );

  return (
    <main className="loan-history-page">
      <header className="loan-history-header">
        <span className="loan-history-eyebrow">AKTIVITAS PEMINJAMAN</span>
        <p>
          {isOrganisasi
            ? 'Riwayat pengajuan barang dan ruangan berdasarkan profil peminjam.'
            : 'Riwayat pengajuan peminjaman ruangan berdasarkan profil peminjam.'}
        </p>
      </header>

      <div className="loan-history-grid">
        {isOrganisasi ? (
          <section aria-labelledby="item-history-title">
            <Card className="loan-history-card">
              <div className="loan-history-card__header">
                <div className="loan-history-card__icon loan-history-card__icon--item">
                  <Package size={20} aria-hidden="true" />
                </div>
                <div>
                  <h2 id="item-history-title">Riwayat Peminjaman Barang</h2>
                  <p>
                    <Users size={14} aria-hidden="true" />
                    {`Organisasi · ${organizationName}`}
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
                        {visibleItems.map((record) => {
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
                                {`${record.namaOrganisasi ?? organizationName ?? 'Organisasi'}${record.namaKegiatan ? ` · ${record.namaKegiatan}` : ''}`}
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
                  <HistoryPagination
                    currentPage={itemPage}
                    pageCount={itemPageCount}
                    onPageChange={setItemPage}
                  />
                </div>
              )}
            </Card>
          </section>
        ) : null}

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
              <p role="status">Memuat riwayat peminjaman ruangan…</p>
            ) : roomHistoryError ? (
              <ErrorState
                title="Riwayat ruangan gagal dimuat"
                onRetry={() => {
                  setRoomHistoryLoading(true);
                  setRoomHistoryError(false);
                  setRoomHistoryAttempt((attempt) => attempt + 1);
                }}
              />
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
                      {visibleRooms.map((record) => (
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
                <HistoryPagination
                  currentPage={roomPage}
                  pageCount={roomPageCount}
                  onPageChange={setRoomPage}
                />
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

function HistoryPagination({
  currentPage,
  pageCount,
  onPageChange,
}: {
  currentPage: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;

  const pageNumbers = Array.from(
    { length: pageCount },
    (_, index) => index + 1,
  );
  const visiblePages = pageNumbers.filter(
    (page) =>
      page === 1 || page === pageCount || Math.abs(page - currentPage) <= 1,
  );
  const paginationItems: (number | 'ellipsis')[] = [];

  visiblePages.forEach((page, index) => {
    const previousPage = visiblePages[index - 1];
    if (previousPage !== undefined && page - previousPage > 1) {
      paginationItems.push('ellipsis');
    }
    paginationItems.push(page);
  });

  return (
    <nav
      className="loan-history-pagination"
      aria-label="Navigasi halaman riwayat"
    >
      <button
        type="button"
        className="loan-history-pagination__arrow"
        onClick={() => onPageChange(1)}
        disabled={currentPage === 1}
        aria-label="Halaman pertama"
      >
        «
      </button>
      <button
        type="button"
        className="loan-history-pagination__arrow"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        aria-label="Halaman sebelumnya"
      >
        ‹
      </button>
      {paginationItems.map((item, index) =>
        item === 'ellipsis' ? (
          <span
            className="loan-history-pagination__ellipsis"
            key={`ellipsis-${index}`}
            aria-hidden="true"
          >
            …
          </span>
        ) : (
          <button
            type="button"
            key={item}
            className="loan-history-pagination__page"
            onClick={() => onPageChange(item)}
            aria-label={`Halaman ${item}`}
            aria-current={currentPage === item ? 'page' : undefined}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        className="loan-history-pagination__arrow"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === pageCount}
        aria-label="Halaman berikutnya"
      >
        ›
      </button>
      <button
        type="button"
        className="loan-history-pagination__arrow"
        onClick={() => onPageChange(pageCount)}
        disabled={currentPage === pageCount}
        aria-label="Halaman terakhir"
      >
        »
      </button>
    </nav>
  );
}

function HistoryEmpty({ message }: { message: string }) {
  return <EmptyState title={message} />;
}
