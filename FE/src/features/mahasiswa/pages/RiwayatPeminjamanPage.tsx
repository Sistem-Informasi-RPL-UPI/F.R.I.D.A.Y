import { Navigate } from 'react-router';
import { Archive, Building2, Users } from 'lucide-react';
import { EmptyState, ErrorState } from '@/shared/components';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Card } from '../../../shared/ui';
import { useCurrentUser } from '../../auth';
import { fetchRoomLoansFromApi } from '../api/roomBookingApi';
import './RiwayatPeminjamanPage.css';

const HISTORY_PAGE_SIZE = 5;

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

// Organization history has its own route. Laravel scopes student loans by user_id.
function sortRoomHistory(
  records: Awaited<ReturnType<typeof fetchRoomLoansFromApi>>,
) {
  return [...records].sort((a, b) =>
    (b.date + b.startTime).localeCompare(a.date + a.startTime),
  );
}

export function RiwayatPeminjamanPage() {
  const { data: user } = useCurrentUser();
  const [roomPage, setRoomPage] = useState(1);
  const history = useQuery({
    queryKey: ['room-loans', 'history', user?.id],
    enabled: user?.role === 'student',
    queryFn: fetchRoomLoansFromApi,
    select: sortRoomHistory,
  });
  const filteredRooms = history.data ?? [];
  const roomPageCount = Math.ceil(filteredRooms.length / HISTORY_PAGE_SIZE);
  if (user && user.role !== 'student')
    return <Navigate to="/admin/peminjaman-ruangan" replace />;
  const currentPage = Math.min(roomPage, Math.max(1, roomPageCount));
  const visibleRooms = filteredRooms.slice(
    (currentPage - 1) * HISTORY_PAGE_SIZE,
    currentPage * HISTORY_PAGE_SIZE,
  );

  return (
    <main className="loan-history-page">
      <header className="loan-history-header">
        <span className="loan-history-eyebrow">AKTIVITAS PEMINJAMAN</span>
        <p>Riwayat pengajuan peminjaman ruangan berdasarkan profil peminjam.</p>
      </header>

      <div className="loan-history-grid">
        <section aria-labelledby="room-history-title">
          <Card className="loan-history-card">
            <div className="loan-history-card__header">
              <div className="loan-history-card__icon loan-history-card__icon--room">
                <Building2 size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 id="room-history-title">Riwayat Peminjaman Ruangan</h2>
                <p>
                  <Users size={14} aria-hidden="true" /> PJ Mahasiswa ·{' '}
                  {user?.name}
                </p>
              </div>
              <Badge tone="secondary">{filteredRooms.length} pengajuan</Badge>
            </div>

            {history.isPending ? (
              <p role="status">Memuat riwayat peminjaman ruangan…</p>
            ) : history.isError ? (
              <ErrorState
                title="Riwayat ruangan gagal dimuat"
                onRetry={() => void history.refetch()}
              />
            ) : filteredRooms.length === 0 ? (
              <HistoryEmpty message="Belum ada riwayat peminjaman ruangan." />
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
                  currentPage={currentPage}
                  pageCount={roomPageCount}
                  onPageChange={setRoomPage}
                />
              </div>
            )}
          </Card>
        </section>
      </div>
      <p className="loan-history-note">
        <Archive size={14} aria-hidden="true" /> Riwayat ditampilkan sesuai akun
        yang sedang masuk.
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
