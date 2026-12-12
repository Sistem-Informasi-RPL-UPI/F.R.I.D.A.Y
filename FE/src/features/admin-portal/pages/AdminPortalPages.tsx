import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Grid3x3,
  IdCard,
  KeyRound,
  Package,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { authQueryKey, ProfileBiodataForm, useAuth } from '../../auth';
import { formatIsoDateId } from '../../../shared/campus-map';
import { useJadwalStore } from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Heading,
  Separator,
  Text,
} from '../../../shared/ui';
import { getRoomLoanStatusMeta } from '../../organisasi';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoans,
} from '../api/adminRoomLoansApi';
import {
  ADMIN_SCHEDULE_QUERY_KEYS,
  fetchAdminScheduleChanges,
} from '../api/adminScheduleChangesApi';

interface AdminStatCard {
  id: string;
  title: string;
  count: string;
  subtext: string;
  Icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  accentColor: string;
}

function AdminStatGrid({
  label,
  cards,
}: {
  label: string;
  cards: readonly AdminStatCard[];
}) {
  return (
    <section className="mhs-stats-grid" aria-label={label}>
      {cards.map((card) => (
        <div key={card.id} className="mhs-stat-card">
          <div className="mhs-stat-card__header">
            <div
              className="mhs-stat-card__icon"
              style={{ backgroundColor: card.iconBg, color: card.iconColor }}
            >
              <card.Icon size={18} strokeWidth={2} aria-hidden="true" />
            </div>
            <span className="mhs-stat-card__title">{card.title}</span>
          </div>
          <div className="mhs-stat-card__body">
            <span className="mhs-stat-card__count">{card.count}</span>
            <span className="mhs-stat-card__subtext">{card.subtext}</span>
          </div>
          <div
            className="mhs-stat-card__corner"
            style={{ backgroundColor: card.accentColor }}
            aria-hidden="true"
          />
        </div>
      ))}
    </section>
  );
}

function SuperAdminDashboard({ displayName }: { displayName: string }) {
  const { dosenList, readyCourses, scheduledCourses, parkedCourses, rooms } =
    useJadwalStore();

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
  const pendingChangesCount = changes.filter(
    (c) => c.status === 'pending',
  ).length;
  const activeLoans = loans.filter((l) =>
    [
      'awaiting_final_document',
      'pending_archive_verification',
      'needs_revision',
      'awaiting_item_return',
    ].includes(l.status),
  );
  const pendingVerifyCount = loans.filter(
    (l) => l.status === 'pending_archive_verification',
  ).length;

  const statCards: readonly AdminStatCard[] = [
    {
      id: 'jadwal-mk',
      title: 'MK Terjadwal di Matriks',
      count: `${scheduledCourses.length} / ${readyCourses.length}`,
      subtext: `${parkedCourses.length} MK berada di panel parkir`,
      Icon: CalendarRange,
      iconBg: '#EEF2FF',
      iconColor: '#1D2BD7',
      accentColor: '#E0E7FF',
    },
    {
      id: 'total-dosen',
      title: 'Data Dosen & Ruangan',
      count: String(dosenList.length),
      subtext: `${rooms.length} ruangan referensi aktif`,
      Icon: IdCard,
      iconBg: '#ECFDF5',
      iconColor: '#10B981',
      accentColor: '#D1FAE5',
    },
    {
      id: 'perubahan-jadwal',
      title: 'Perubahan Jadwal Menunggu',
      count: scheduleChangesQuery.isLoading ? '...' : String(pendingChangesCount),
      subtext: `${changes.length} total pengajuan PJ`,
      Icon: ClipboardCheck,
      iconBg: '#F0F9FF',
      iconColor: '#0284C7',
      accentColor: '#E0F2FE',
    },
    {
      id: 'pengajuan-ormawa',
      title: 'Pengajuan Ormawa Aktif',
      count: roomLoansQuery.isLoading ? '...' : String(activeLoans.length),
      subtext: `${pendingVerifyCount} menunggu verifikasi arsip`,
      Icon: Building2,
      iconBg: '#FFFBEB',
      iconColor: '#F59E0B',
      accentColor: '#FEF3C7',
    },
  ];

  return (
    <div className="mhs-dashboard">
      <section className="mhs-hero">
        <div className="mhs-hero__content">
          <div className="mhs-hero__date">
            PANEL KONTROL ADMIN UTAMA • UPI KAMPUS CIBIRU
          </div>
          <h2 className="mhs-hero__title">Halo, {displayName}</h2>
          <p className="mhs-hero__subtitle">
            Kelola penjadwalan kuliah 37 ruangan bebas bentrok, tinjau
            perubahan jadwal PJ, manajemen akun, dan verifikasi peminjaman
            Ormawa dalam satu tempat.
          </p>
        </div>
        <div className="mhs-hero__graphic" aria-hidden="true">
          <div className="mhs-hero__circle">
            <CalendarRange size={30} strokeWidth={1.8} />
          </div>
        </div>
      </section>

      <AdminStatGrid label="Statistik Admin Utama" cards={statCards} />

      <section className="mhs-quick-access" aria-label="Akses Cepat Admin">
        <div className="mhs-quick-access__intro">
          <span className="mhs-quick-access__tag">AKSES CEPAT ADMIN</span>
          <h3 className="mhs-quick-access__heading">
            Alur Kerja Utama Akademik
          </h3>
          <p className="mhs-quick-access__desc">
            Akses modul penjadwalan, persetujuan PJ, arsip Ormawa, dan akun
            pengguna.
          </p>
        </div>

        <div className="mhs-quick-access__cards">
          <Link
            to="/admin/integrator"
            className="mhs-action-card mhs-action-card--primary"
          >
            <div className="mhs-action-card__icon-wrap">
              <Grid3x3 size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">
                Penjadwalan &amp; Mind Mapping
              </span>
              <span className="mhs-action-card__sub">
                Integrator, ketersediaan dosen, setting waktu &amp; matriks 37
                ruang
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
                Tinjau usulan pindah ruangan atau jam dari PJ Mata Kuliah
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
            to="/admin/peminjaman-ruangan"
            className="mhs-action-card mhs-action-card--outline"
          >
            <div className="mhs-action-card__icon-wrap">
              <Building2 size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">
                Verifikasi &amp; Arsip Ormawa
              </span>
              <span className="mhs-action-card__sub">
                Pantau pengajuan ruangan/barang Ormawa dan verifikasi dokumen
                final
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
            to="/admin/users"
            className="mhs-action-card mhs-action-card--outline"
          >
            <div className="mhs-action-card__icon-wrap">
              <Users size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">Manajemen Akun</span>
              <span className="mhs-action-card__sub">
                Kelola akun dosen, PJ, Ormawa, Sarpras, dan Bagian Arsip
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

      <div className="mhs-bottom-grid">
        <section
          className="mhs-card mhs-activities"
          aria-label="Pengajuan Ormawa Terbaru"
        >
          <div className="mhs-card__header">
            <div>
              <h3 className="mhs-card__title">Pengajuan Ormawa Terbaru</h3>
              <p className="mhs-card__subtitle">
                Data langsung dari alur pengajuan ruangan &amp; barang Ormawa
              </p>
            </div>
            <Link
              to="/admin/peminjaman-ruangan"
              className="mhs-card__action-link"
            >
              Kelola semua
            </Link>
          </div>

          {roomLoansQuery.isLoading ? (
            <p className="mhs-table__date">Memuat daftar pengajuan...</p>
          ) : roomLoansQuery.isError ? (
            <Alert tone="danger">
              Gagal memuat data pengajuan Ormawa dari server.
            </Alert>
          ) : loans.length === 0 ? (
            <p className="mhs-table__date">
              Belum ada pengajuan peminjaman Ormawa yang masuk.
            </p>
          ) : (
            <div className="mhs-table-wrapper">
              <table className="mhs-table">
                <thead>
                  <tr>
                    <th>ORGANISASI / PIC</th>
                    <th>KEGIATAN &amp; FASILITAS</th>
                    <th>JADWAL</th>
                    <th>STATUS</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {loans.slice(0, 5).map((loan) => {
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
                            {loan.items.length > 0
                              ? ` • ${loan.items.length} jenis barang`
                              : ''}
                          </div>
                        </td>
                        <td className="mhs-table__date">
                          {formatIsoDateId(loan.booking_date)}
                          <div>
                            {loan.start_time ?? '-'} - {loan.end_time ?? '-'}
                          </div>
                        </td>
                        <td>
                          <Badge tone={statusMeta.tone}>
                            {statusMeta.label}
                          </Badge>
                        </td>
                        <td>
                          <Link to="/admin/peminjaman-ruangan">
                            <Button size="sm" variant="outline">
                              Tinjau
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

        <section
          className="mhs-card mhs-info-card"
          aria-label="Status Integrasi Jadwal"
        >
          <div className="mhs-card__header">
            <div>
              <h3 className="mhs-card__title">Integrasi Sistem</h3>
              <p className="mhs-card__subtitle">
                Sinkronisasi Jadwal &amp; Peminjaman
              </p>
            </div>
            <div className="mhs-info-card__bell" aria-hidden="true">
              <ShieldCheck size={18} strokeWidth={2} />
            </div>
          </div>

          <div className="mhs-info-list">
            <article className="mhs-info-item">
              <div className="mhs-info-item__date-badge mhs-info-item__date-badge--blue">
                37 RUANG
              </div>
              <div className="mhs-info-item__content">
                <h4 className="mhs-info-item__title">
                  Proteksi Bentrok Jadwal Kuliah
                </h4>
                <p className="mhs-info-item__body">
                  Slot ruangan yang sudah terisi jadwal perkuliahan di Matriks
                  Mind Mapping otomatis terkunci dari peminjaman Ormawa maupun
                  perubahan jadwal pada jam yang sama.
                </p>
              </div>
            </article>

            <article className="mhs-info-item">
              <div className="mhs-info-item__date-badge mhs-info-item__date-badge--yellow">
                07:00-17:00
              </div>
              <div className="mhs-info-item__content">
                <h4 className="mhs-info-item__title">
                  Jam Operasional Perkuliahan
                </h4>
                <p className="mhs-info-item__body">
                  Pos 1-6 (Sesi Pagi 07:00-12:00), Istirahat (12:00-13:00), dan
                  Pos 7-11 (Sesi Siang/Sore 13:00-17:00).
                </p>
              </div>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}

function SarprasDashboard({ displayName }: { displayName: string }) {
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
      iconBg: '#EEF2FF',
      iconColor: '#1D2BD7',
      accentColor: '#E0E7FF',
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
      count: scheduleChangesQuery.isLoading ? '...' : String(pendingChangesCount),
      subtext: 'Permintaan pindah ruang/jam PJ',
      Icon: Clock,
      iconBg: '#F0F9FF',
      iconColor: '#0284C7',
      accentColor: '#E0F2FE',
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

      <section className="mhs-quick-access" aria-label="Akses Cepat Sarpras">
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
          <Alert tone="danger">
            Gagal memuat data peminjaman fasilitas dari server.
          </Alert>
        ) : activeLoans.length === 0 ? (
          <p className="mhs-table__date">
            Tidak ada peminjaman Ormawa yang sedang aktif saat ini.
          </p>
        ) : (
          <div className="mhs-table-wrapper">
            <table className="mhs-table">
              <thead>
                <tr>
                  <th>ORGANISASI</th>
                  <th>KEGIATAN &amp; FASILITAS</th>
                  <th>WAKTU</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {activeLoans.slice(0, 6).map((loan) => {
                  const statusMeta = getRoomLoanStatusMeta(loan.status);
                  return (
                    <tr key={loan.id}>
                      <td>
                        <div className="mhs-table__activity">
                          {loan.organization_name}
                        </div>
                        <div className="mhs-table__date">
                          PIC: {loan.pic_name ?? '-'} ({loan.pic_phone ?? '-'})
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
                          {loan.items.length > 0
                            ? ` • ${loan.items.map((i) => `${i.item_name ?? 'Barang'} (${i.quantity})`).join(', ')}`
                            : ''}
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

function ArsipDashboard({ displayName }: { displayName: string }) {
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
          <Alert tone="danger">
            Gagal memuat antrean verifikasi dokumen dari server.
          </Alert>
        ) : queueRows.length === 0 ? (
          <p className="mhs-table__date">
            Belum ada pengajuan Ormawa untuk diverifikasi.
          </p>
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

  return <SuperAdminDashboard displayName={displayName} />;
}

export function AdminPeminjamanRuanganPage() {
  const { rooms, scheduledCourses } = useJadwalStore();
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
  const { readyCourses, scheduledCourses, dosenList } = useJadwalStore();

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

export function AdminPengaturanAkunPage() {
  const auth = useAuth();
  const queryClient = useQueryClient();

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <div>
          <Badge tone="primary">Profil Administrator</Badge>
        </div>
        <Heading as="h2" size="h5">
          Pengaturan Akun &amp; Biodata Admin
        </Heading>
        <Text size="sm" tone="muted">
          Kelola foto profil, biodata diri, dan keamanan akun pengelola layanan
          FRIDAY.
        </Text>
      </header>

      {auth.data ? (
        <Card>
          <CardHeader className="block pb-4">
            <CardTitle>Biodata Profil Administrator</CardTitle>
            <CardDescription className="mt-1">
              Lengkapi atau perbarui informasi identitas dan foto profil Anda.
            </CardDescription>
          </CardHeader>
          <Separator className="mb-6" />
          <CardContent>
            <ProfileBiodataForm
              user={auth.data}
              mode="edit"
              onSaved={(updatedUser) => {
                queryClient.setQueryData(authQueryKey, updatedUser);
                toast.success('Biodata profil berhasil diperbarui.');
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="block pb-2">
            <CardTitle>Admin Akademik</CardTitle>
            <CardDescription className="mt-1">
              Unit Kerja: Program Studi Rekayasa Perangkat Lunak, UPI Kampus
              Cibiru.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Keamanan Kata Sandi</CardTitle>
          <CardDescription>
            Perbarui kata sandi akun Anda secara berkala.
          </CardDescription>
        </div>
        <Link
          to="/admin/ubah-kata-sandi"
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          <KeyRound className="size-4" aria-hidden="true" />
          <span>Ubah Kata Sandi</span>
        </Link>
      </Card>
    </div>
  );
}
