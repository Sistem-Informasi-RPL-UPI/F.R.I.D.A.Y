import { EmptyState, ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import { Archive, ArrowRight, Clock, FileCheck2, Package } from 'lucide-react';
import { Link } from 'react-router';
import { formatIsoDateId } from '../../../shared/campus-map';
import { Badge, Button } from '../../../shared/ui';
import { getRoomLoanStatusMeta } from '../../organisasi';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoans,
} from '../api/adminRoomLoansApi';

import { AdminStatGrid, type AdminStatCard } from './AdminStatGrid';

export function ArsipDashboard({ displayName }: { displayName: string }) {
  const roomLoansQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.list(),
    queryFn: () => fetchAdminRoomLoans(),
  });

  const loans = roomLoansQuery.data ?? [];
  const pendingVerification = loans.filter(
    (l) => l.status === 'pending_archive_verification',
  );
  const awaitingDocsCount = loans.filter(
    (l) =>
      l.status === 'awaiting_final_document' || l.status === 'needs_revision',
  ).length;
  const awaitingReturnCount = loans.filter(
    (l) => l.status === 'awaiting_item_return',
  ).length;
  const completedCount = loans.filter((l) => l.status === 'completed').length;

  const statCards: readonly AdminStatCard[] = [
    {
      id: 'arsip-pending-verify',
      title: 'Perlu Verifikasi Arsip',
      count: roomLoansQuery.isLoading
        ? '...'
        : String(pendingVerification.length),
      subtext: 'Dokumen final menunggu diperiksa',
      Icon: FileCheck2,
      iconBg: '#EEF2FF',
      iconColor: '#1D2BD7',
      accentColor: '#E0E7FF',
    },
    {
      id: 'arsip-awaiting-docs',
      title: 'Menunggu Dokumen / Revisi',
      count: roomLoansQuery.isLoading ? '...' : String(awaitingDocsCount),
      subtext: 'Sedang proses tanda tangan & cap manual',
      Icon: Clock,
      iconBg: '#FFFBEB',
      iconColor: '#F59E0B',
      accentColor: '#FEF3C7',
    },
    {
      id: 'arsip-awaiting-return',
      title: 'Menunggu Pengembalian Barang',
      count: roomLoansQuery.isLoading ? '...' : String(awaitingReturnCount),
      subtext: 'Dokumen valid, menunggu ceklis pengembalian',
      Icon: Package,
      iconBg: '#F0F9FF',
      iconColor: '#0284C7',
      accentColor: '#E0F2FE',
    },
    {
      id: 'arsip-completed',
      title: 'Arsip Digital Selesai',
      count: roomLoansQuery.isLoading ? '...' : String(completedCount),
      subtext: 'Resmi terarsip di sistem',
      Icon: Archive,
      iconBg: '#ECFDF5',
      iconColor: '#10B981',
      accentColor: '#D1FAE5',
    },
  ];

  const queueRows =
    pendingVerification.length > 0 ? pendingVerification : loans.slice(0, 5);

  return (
    <div className="mhs-dashboard">
      <section className="mhs-hero">
        <div className="mhs-hero__content">
          <div className="mhs-hero__date">
            PANEL BAGIAN ARSIP • UPI KAMPUS CIBIRU
          </div>
          <h2 className="mhs-hero__title">Halo, {displayName}</h2>
          <p className="mhs-hero__subtitle">
            Periksa kelengkapan dokumen final bertanda tangan basah dan cap
            Akademik dari Ormawa sebelum menyimpan pengajuan ke Arsip Digital.
          </p>
        </div>
        <div className="mhs-hero__graphic" aria-hidden="true">
          <div className="mhs-hero__circle">
            <Archive size={30} strokeWidth={1.8} />
          </div>
        </div>
      </section>

      <AdminStatGrid label="Statistik Bagian Arsip" cards={statCards} />

      <section className="mhs-quick-access" aria-label="Akses Cepat Arsip">
        <div className="mhs-quick-access__intro">
          <span className="mhs-quick-access__tag">AKSES CEPAT ARSIP</span>
          <h3 className="mhs-quick-access__heading">
            Verifikasi Dokumen Final Ormawa
          </h3>
          <p className="mhs-quick-access__desc">
            Tinjau dokumen scan yang diunggah Ormawa atau minta revisi jika
            tanda tangan/cap belum lengkap.
          </p>
        </div>

        <div className="mhs-quick-access__cards">
          <Link
            to="/admin/peminjaman-ruangan"
            className="mhs-action-card mhs-action-card--primary"
          >
            <div className="mhs-action-card__icon-wrap">
              <FileCheck2 size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">
                Buka Antrean Verifikasi &amp; Arsip
              </span>
              <span className="mhs-action-card__sub">
                {pendingVerification.length} dokumen menunggu verifikasi Anda
              </span>
            </div>
            <ArrowRight
              size={18}
              strokeWidth={2}
              className="mhs-action-card__arrow"
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      <section
        className="mhs-card mhs-activities"
        aria-label="Antrean Verifikasi Dokumen Final"
      >
        <div className="mhs-card__header">
          <div>
            <h3 className="mhs-card__title">
              {pendingVerification.length > 0
                ? 'Antrean Verifikasi Dokumen Final'
                : 'Pengajuan Ormawa Terbaru'}
            </h3>
            <p className="mhs-card__subtitle">
              {pendingVerification.length > 0
                ? 'Dokumen yang sudah diunggah Ormawa dan siap diperiksa'
                : 'Belum ada dokumen baru menunggu verifikasi saat ini'}
            </p>
          </div>
          <Link
            to="/admin/peminjaman-ruangan"
            className="mhs-card__action-link"
          >
            Buka semua
          </Link>
        </div>

        {roomLoansQuery.isLoading ? (
          <p className="mhs-table__date">Memuat antrean dokumen final...</p>
        ) : roomLoansQuery.isError ? (
          <ErrorState
            title="Antrean verifikasi gagal dimuat"
            onRetry={() => void roomLoansQuery.refetch()}
            isRetrying={roomLoansQuery.isFetching}
          />
        ) : queueRows.length === 0 ? (
          <EmptyState
            title="Belum ada dokumen untuk diverifikasi"
            description="Pengajuan Ormawa dengan dokumen final akan muncul di sini."
          />
        ) : (
          <div className="mhs-table-wrapper">
            <table className="mhs-table">
              <thead>
                <tr>
                  <th>ORGANISASI</th>
                  <th>KEGIATAN &amp; FASILITAS</th>
                  <th>JADWAL</th>
                  <th>STATUS</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {queueRows.map((loan) => {
                  const statusMeta = getRoomLoanStatusMeta(loan.status);
                  return (
                    <tr key={loan.id}>
                      <td>
                        <div className="mhs-table__activity">
                          {loan.organization_name}
                        </div>
                        <div className="mhs-table__date">
                          PIC: {loan.pic_name ?? '-'}
                        </div>
                      </td>
                      <td>
                        <div className="mhs-table__activity">
                          {loan.event_name}
                        </div>
                        <div className="mhs-table__date">
                          {loan.room
                            ? `${loan.room.short_code ?? loan.room.code} (${loan.room.name})`
                            : 'Barang Saja'}
                        </div>
                      </td>
                      <td className="mhs-table__date">
                        {formatIsoDateId(loan.booking_date)}
                        <div>
                          {loan.start_time ?? '-'} - {loan.end_time ?? '-'}
                        </div>
                      </td>
                      <td>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </td>
                      <td>
                        <Link to="/admin/peminjaman-ruangan">
                          <Button size="sm" variant="primary">
                            Periksa
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
