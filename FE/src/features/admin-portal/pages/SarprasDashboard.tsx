import { EmptyState, ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Package,
} from 'lucide-react';
import { Link } from 'react-router';
import { formatIsoDateId } from '../../../shared/campus-map';
import { Badge } from '../../../shared/ui';
import { getRoomLoanStatusMeta } from '../../organisasi';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoans,
} from '../api/adminRoomLoansApi';
import {
  ADMIN_SCHEDULE_QUERY_KEYS,
  fetchAdminScheduleChanges,
} from '../api/adminScheduleChangesApi';

import { AdminStatGrid, type AdminStatCard } from './AdminStatGrid';

export function SarprasDashboard({ displayName }: { displayName: string }) {
  const roomLoansQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.list(),
    queryFn: () => fetchAdminRoomLoans(),
  });

  const scheduleChangesQuery = useQuery({
    queryKey: ADMIN_SCHEDULE_QUERY_KEYS.scheduleChanges(false, 'all', 'all'),
    queryFn: () => fetchAdminScheduleChanges({ is_merge_request: false }),
  });

  const loans = roomLoansQuery.data ?? [];
  const changes = scheduleChangesQuery.data ?? [];
  const activeLoans = loans.filter((l) =>
    [
      'awaiting_final_document',
      'pending_archive_verification',
      'needs_revision',
      'awaiting_item_return',
    ].includes(l.status),
  );
  const awaitingReturnCount = loans.filter(
    (l) => l.status === 'awaiting_item_return',
  ).length;
  const pendingChangesCount = changes.filter(
    (c) => c.status === 'pending',
  ).length;
  const completedCount = loans.filter((l) => l.status === 'completed').length;

  const statCards: readonly AdminStatCard[] = [
    {
      id: 'sarpras-active-loans',
      title: 'Pengajuan Ormawa Aktif',
      count: roomLoansQuery.isLoading ? '...' : String(activeLoans.length),
      subtext: `${loans.length} total pengajuan tercatat`,
      Icon: Building2,
      iconBg: '#e6eeff',
      iconColor: '#0038f5',
      accentColor: '#d5e2ff',
    },
    {
      id: 'sarpras-item-return',
      title: 'Menunggu Pengembalian Barang',
      count: roomLoansQuery.isLoading ? '...' : String(awaitingReturnCount),
      subtext: 'Pengajuan dengan inventaris aktif',
      Icon: Package,
      iconBg: '#FFFBEB',
      iconColor: '#F59E0B',
      accentColor: '#FEF3C7',
    },
    {
      id: 'sarpras-schedule-changes',
      title: 'Perubahan Jadwal Menunggu',
      count: scheduleChangesQuery.isLoading
        ? '...'
        : scheduleChangesQuery.isError
          ? '—'
          : String(pendingChangesCount),
      subtext: 'Permintaan pindah ruang/jam PJ',
      Icon: Clock,
      iconBg: '#e6eeff',
      iconColor: '#0038f5',
      accentColor: '#d5e2ff',
    },
    {
      id: 'sarpras-completed',
      title: 'Terarsip Selesai',
      count: roomLoansQuery.isLoading ? '...' : String(completedCount),
      subtext: 'Pengajuan selesai dan terarsip',
      Icon: CheckCircle2,
      iconBg: '#ECFDF5',
      iconColor: '#10B981',
      accentColor: '#D1FAE5',
    },
  ];

  return (
    <div className="mhs-dashboard">
      <section className="mhs-hero">
        <div className="mhs-hero__content">
          <div className="mhs-hero__date">
            PANEL OPERASIONAL SARPRAS • UPI KAMPUS CIBIRU
          </div>
          <h2 className="mhs-hero__title">Halo, {displayName}</h2>
          <p className="mhs-hero__subtitle">
            Pantau okupansi ruangan, inventaris barang yang dipinjam Ormawa,
            serta tinjau perubahan jadwal ruangan dari PJ Mata Kuliah.
          </p>
        </div>
        <div className="mhs-hero__graphic" aria-hidden="true">
          <div className="mhs-hero__circle">
            <Building2 size={30} strokeWidth={1.8} />
          </div>
        </div>
      </section>

      <AdminStatGrid label="Statistik Petugas Sarpras" cards={statCards} />
      {scheduleChangesQuery.isError && (
        <ErrorState
          title="Pengajuan perubahan jadwal gagal dimuat"
          onRetry={() => void scheduleChangesQuery.refetch()}
          isRetrying={scheduleChangesQuery.isFetching}
        />
      )}

      <section
        className="mhs-quick-access mhs-quick-access--pj"
        aria-label="Akses Cepat Sarpras"
      >
        <div className="mhs-quick-access__intro">
          <span className="mhs-quick-access__tag">AKSES CEPAT SARPRAS</span>
          <h3 className="mhs-quick-access__heading">
            Operasional Ruangan &amp; Inventaris
          </h3>
          <p className="mhs-quick-access__desc">
            Kelola fasilitas kampus, peminjaman barang, dan penyesuaian jadwal
            ruangan.
          </p>
        </div>

        <div className="mhs-quick-access__cards">
          <Link
            to="/admin/peminjaman-ruangan"
            className="mhs-action-card mhs-action-card--primary"
          >
            <div className="mhs-action-card__icon-wrap">
              <Building2 size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">
                Pemantauan Ruangan &amp; Denah
              </span>
              <span className="mhs-action-card__sub">
                Lihat okupansi ruangan dan daftar peminjaman Ormawa aktif
              </span>
            </div>
            <ArrowRight
              size={18}
              strokeWidth={2}
              className="mhs-action-card__arrow"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/admin/peminjaman-barang"
            className="mhs-action-card mhs-action-card--outline"
          >
            <div className="mhs-action-card__icon-wrap">
              <Package size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">
                Kelola Peminjaman Barang
              </span>
              <span className="mhs-action-card__sub">
                Pantau stok alat, proyektor, audio, dan pengembalian barang
              </span>
            </div>
            <ArrowRight
              size={18}
              strokeWidth={2}
              className="mhs-action-card__arrow"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/admin/persetujuan-jadwal"
            className="mhs-action-card mhs-action-card--outline"
          >
            <div className="mhs-action-card__icon-wrap">
              <ClipboardCheck size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">
                Persetujuan Perubahan Jadwal
              </span>
              <span className="mhs-action-card__sub">
                Setujui atau tolak perpindahan jadwal ruangan PJ Mata Kuliah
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
        aria-label="Daftar Peminjaman Ormawa Aktif"
      >
        <div className="mhs-card__header">
          <div>
            <h3 className="mhs-card__title">Peminjaman Ruangan &amp; Barang</h3>
            <p className="mhs-card__subtitle">
              Daftar peminjaman Ormawa yang sedang berlangsung atau menunggu
              kelengkapan
            </p>
          </div>
          <Link
            to="/admin/peminjaman-ruangan"
            className="mhs-card__action-link"
          >
            Lihat detail
          </Link>
        </div>

        {roomLoansQuery.isLoading ? (
          <p className="mhs-table__date">Memuat peminjaman fasilitas...</p>
        ) : roomLoansQuery.isError ? (
          <ErrorState
            title="Peminjaman fasilitas gagal dimuat"
            onRetry={() => void roomLoansQuery.refetch()}
            isRetrying={roomLoansQuery.isFetching}
          />
        ) : activeLoans.length === 0 ? (
          <EmptyState
            title="Tidak ada peminjaman aktif"
            description="Peminjaman Ormawa yang sedang berlangsung akan muncul di sini."
          />
        ) : (
          <div className="mhs-table-wrapper">
            <table className="mhs-table sarpras-loans-table">
              <thead>
                <tr>
                  <th className="sarpras-loans-table__col-org">ORGANISASI</th>
                  <th className="sarpras-loans-table__col-event">
                    KEGIATAN &amp; FASILITAS
                  </th>
                  <th className="sarpras-loans-table__col-time">WAKTU</th>
                  <th className="sarpras-loans-table__col-status">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {activeLoans.slice(0, 6).map((loan) => {
                  const statusMeta = getRoomLoanStatusMeta(loan.status);
                  const uniqueItems = Array.from(
                    loan.items.reduce((acc, item) => {
                      const label = item.item_name ?? 'Barang';
                      const prev = acc.get(label) ?? 0;
                      acc.set(label, Math.max(prev, item.quantity));
                      return acc;
                    }, new Map<string, number>()),
                  );

                  return (
                    <tr key={loan.id}>
                      <td>
                        <div className="sarpras-loans-table__title">
                          {loan.organization_name}
                        </div>
                        <div className="sarpras-loans-table__meta">
                          PIC: {loan.pic_name ?? '-'}
                        </div>
                        {loan.pic_phone ? (
                          <div className="sarpras-loans-table__sub">
                            {loan.pic_phone}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <div className="sarpras-loans-table__title">
                          {loan.event_name}
                        </div>
                        <div className="sarpras-loans-table__tags">
                          <span className="sarpras-loans-table__tag sarpras-loans-table__tag--room">
                            {loan.room
                              ? `${loan.room.short_code ?? loan.room.code} · ${loan.room.name}`
                              : 'Peminjaman Barang Saja'}
                          </span>
                          {uniqueItems.map(([name, qty]) => (
                            <span
                              key={name}
                              className="sarpras-loans-table__tag"
                            >
                              {name} ({qty})
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="sarpras-loans-table__date">
                          {formatIsoDateId(loan.booking_date)}
                        </div>
                        <div className="sarpras-loans-table__time">
                          {loan.start_time ?? '-'} – {loan.end_time ?? '-'}
                        </div>
                      </td>
                      <td className="sarpras-loans-table__status-cell">
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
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
