import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  ArrowRight,
  BarChart2,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Filter,
  Folder,
  Link2,
  Megaphone,
  MoreHorizontal,
  Package,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth';
import { formatIsoDateId } from '../../../shared/campus-map';
import { matchesProdiFilter, useJadwalStore } from '../../../shared/jadwal';
import { Alert, Badge, Button, Card } from '../../../shared/ui';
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

const PRODI_ANALYTICS_LIST = [
  'PGSD',
  'PGPAUD',
  'TEKKOM',
  'RPL',
  'PMM',
  'MKDU',
] as const;

type AnalyticsMetricMode = 'mk' | 'sks';

interface ProdiAnalyticsDatum {
  prodi: string;
  scheduledMk: number;
  parkedMk: number;
  totalMk: number;
  scheduledSks: number;
  parkedSks: number;
  totalSks: number;
}

function computeNiceAxisMax(rawMax: number): number {
  if (rawMax <= 20) return 20;
  if (rawMax <= 40) return 40;
  if (rawMax <= 80) return 80;
  if (rawMax <= 120) return 120;
  if (rawMax <= 200) return 200;
  return Math.ceil(rawMax / 40) * 40;
}

interface PendingApprovalPreview {
  id: string;
  title: string;
  meta: string;
  statusLabel: string;
  to: string;
  Icon: LucideIcon;
}

const DEFAULT_PENDING_APPROVALS: readonly PendingApprovalPreview[] = [
  {
    id: 'pa-1',
    title: 'Perubahan Jadwal Kuliah',
    meta: 'Diajukan oleh BAAK • 2 jam yang lalu',
    statusLabel: 'Menunggu',
    to: '/admin/persetujuan-jadwal',
    Icon: Calendar,
  },
  {
    id: 'pa-2',
    title: 'Pengajuan Peminjaman Ruangan',
    meta: 'Diajukan oleh HIMA Informatika • 3 jam yang lalu',
    statusLabel: 'Menunggu',
    to: '/admin/peminjaman-ruangan',
    Icon: Users,
  },
  {
    id: 'pa-3',
    title: 'Pengajuan Kegiatan Ormawa',
    meta: 'Diajukan oleh BEM FT • 5 jam yang lalu',
    statusLabel: 'Menunggu',
    to: '/admin/peminjaman-ruangan',
    Icon: FileText,
  },
];

interface DataManagementRow {
  id: string;
  title: string;
  category: 'Akademik' | 'Sarana' | 'Ormawa';
  proposer: string;
  date: string;
  status: 'Menunggu' | 'Diproses' | 'Disetujui';
  to: string;
}

const DEFAULT_MANAGEMENT_ROWS: readonly DataManagementRow[] = [
  {
    id: 'dm-1',
    title: 'Perubahan Jadwal Kuliah',
    category: 'Akademik',
    proposer: 'Prodi Informatika',
    date: '10 Jun 2025, 09:30',
    status: 'Menunggu',
    to: '/admin/persetujuan-jadwal',
  },
  {
    id: 'dm-2',
    title: 'Peminjaman Ruangan Seminar',
    category: 'Sarana',
    proposer: 'HIMA Sistem Informasi',
    date: '09 Jun 2025, 14:20',
    status: 'Diproses',
    to: '/admin/peminjaman-ruangan',
  },
  {
    id: 'dm-3',
    title: 'Kegiatan Dies Natalis',
    category: 'Ormawa',
    proposer: 'BEM FT',
    date: '08 Jun 2025, 11:15',
    status: 'Disetujui',
    to: '/admin/peminjaman-ruangan',
  },
];

function SuperAdminDashboard() {
  const { dosenList, readyCourses, scheduledCourses, parkedCourses, rooms } =
    useJadwalStore();
  const [analyticsMetric, setAnalyticsMetric] =
    useState<AnalyticsMetricMode>('mk');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua Data');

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

  const kpiCards = [
    {
      id: 'jadwal-mk',
      count: `${scheduledCourses.length} / ${readyCourses.length}`,
      subtext: `${parkedCourses.length} MK berada di panel parkir`,
      Icon: Calendar,
      iconBg: '#e9efff',
      iconColor: '#0038f5',
    },
    {
      id: 'total-dosen',
      count: String(dosenList.length),
      subtext: `${rooms.length} ruangan referensi aktif`,
      Icon: Users,
      iconBg: '#e6f7f4',
      iconColor: '#0d9488',
    },
    {
      id: 'perubahan-jadwal',
      count: scheduleChangesQuery.isLoading
        ? '...'
        : String(pendingChangesCount),
      subtext: `${changes.length} total pengajuan PJ`,
      Icon: FileCheck2,
      iconBg: '#e9efff',
      iconColor: '#0038f5',
    },
    {
      id: 'pengajuan-ormawa',
      count: roomLoansQuery.isLoading ? '...' : String(activeLoans.length),
      subtext: `${pendingVerifyCount} menunggu verifikasi arsip`,
      Icon: Building2,
      iconBg: '#fff4e5',
      iconColor: '#f59e0b',
    },
  ];

  const prodiChartData: readonly ProdiAnalyticsDatum[] =
    PRODI_ANALYTICS_LIST.map((prodi) => {
      const sched = scheduledCourses.filter((c) =>
        matchesProdiFilter(c.prodi, prodi),
      );
      const parked = parkedCourses.filter((c) =>
        matchesProdiFilter(c.prodi, prodi),
      );
      const scheduledSks = sched.reduce((sum, c) => sum + (c.sks || 0), 0);
      const parkedSks = parked.reduce((sum, c) => sum + (c.sks || 0), 0);
      return {
        prodi,
        scheduledMk: sched.length,
        parkedMk: parked.length,
        totalMk: sched.length + parked.length,
        scheduledSks,
        parkedSks,
        totalSks: scheduledSks + parkedSks,
      };
    });

  const totalChartMk = prodiChartData.reduce((sum, d) => sum + d.totalMk, 0);
  const totalChartSks = prodiChartData.reduce((sum, d) => sum + d.totalSks, 0);
  const hasChartData = totalChartMk > 0;

  const chartRawMax = prodiChartData.reduce((acc, d) => {
    const primary = analyticsMetric === 'mk' ? d.scheduledMk : d.scheduledSks;
    const secondary = analyticsMetric === 'mk' ? d.parkedMk : d.parkedSks;
    return Math.max(acc, primary, secondary);
  }, 0);
  const chartAxisMax = computeNiceAxisMax(chartRawMax);
  const chartYTicks = [
    chartAxisMax,
    Math.round(chartAxisMax * 0.75),
    Math.round(chartAxisMax * 0.5),
    Math.round(chartAxisMax * 0.25),
    0,
  ];

  const managementRows: readonly DataManagementRow[] =
    loans.length > 0
      ? loans.slice(0, 5).map((loan, idx) => {
          const mappedStatus: DataManagementRow['status'] =
            loan.status === 'completed'
              ? 'Disetujui'
              : loan.status === 'pending_archive_verification' ||
                  loan.status === 'awaiting_final_document'
                ? 'Menunggu'
                : 'Diproses';
          return {
            id: String(loan.id ?? idx),
            title: loan.event_name,
            category: loan.room ? 'Sarana' : 'Ormawa',
            proposer: loan.organization_name,
            date: `${formatIsoDateId(loan.booking_date)}, ${loan.start_time ?? '09:00'}`,
            status: mappedStatus,
            to: '/admin/peminjaman-ruangan',
          };
        })
      : DEFAULT_MANAGEMENT_ROWS;

  const filteredRows =
    categoryFilter === 'Semua Data'
      ? managementRows
      : managementRows.filter((row) => row.category === categoryFilter);

  function handleExportCsv() {
    const header = ['No', 'Judul', 'Kategori', 'Pengusul', 'Tanggal', 'Status'];
    const lines = [
      header.join(','),
      ...filteredRows.map((row, index) =>
        [
          index + 1,
          `"${row.title.replace(/"/g, '""')}"`,
          row.category,
          `"${row.proposer.replace(/"/g, '""')}"`,
          `"${row.date}"`,
          row.status,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'manajemen-data-friday.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="adm-dash">
      {/* Row 1: 4 Horizontal KPI Stat Cards */}
      <section className="adm-kpi-grid" aria-label="Statistik Admin Utama">
        {kpiCards.map((card) => (
          <div key={card.id} className="adm-kpi-card">
            <div
              className="adm-kpi-card__icon"
              style={{ backgroundColor: card.iconBg, color: card.iconColor }}
              aria-hidden="true"
            >
              <card.Icon size={22} strokeWidth={1.9} />
            </div>
            <div className="adm-kpi-card__body">
              <div className="adm-kpi-card__count">{card.count}</div>
              <div className="adm-kpi-card__subtext">{card.subtext}</div>
            </div>
          </div>
        ))}
      </section>

      {/* Row 2: Analitik Akademik + Persetujuan Tertunda */}
      <div className="adm-mid-grid">
        <section
          className="adm-card adm-analytics-card"
          aria-label="Analitik Akademik"
        >
          <div className="adm-card__header">
            <div className="adm-card__title-group">
              <BarChart2
                size={19}
                strokeWidth={2.1}
                className="adm-card__title-icon"
                aria-hidden="true"
              />
              <h3 className="adm-card__title">Analitik Akademik</h3>
            </div>

            <div className="adm-select-pill">
              <select
                aria-label="Pilih Metrik Analitik Prodi"
                value={analyticsMetric}
                onChange={(e) =>
                  setAnalyticsMetric(e.target.value as AnalyticsMetricMode)
                }
                className="adm-select-pill__native"
              >
                <option value="mk">Jumlah MK per Prodi</option>
                <option value="sks">Jumlah SKS per Prodi</option>
              </select>
              <ChevronDown
                size={14}
                strokeWidth={2.2}
                className="adm-select-pill__chevron"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="adm-chart__legend-row">
            <div className="adm-chart__legend">
              <span className="adm-chart__legend-item">
                <span
                  className="adm-chart__legend-dot adm-chart__legend-dot--primary"
                  aria-hidden="true"
                />
                <span>
                  {analyticsMetric === 'mk' ? 'MK Terjadwal' : 'SKS Terjadwal'}
                </span>
              </span>
              <span className="adm-chart__legend-item">
                <span
                  className="adm-chart__legend-dot adm-chart__legend-dot--draft"
                  aria-hidden="true"
                />
                <span>
                  {analyticsMetric === 'mk' ? 'MK Diparkir' : 'SKS Diparkir'}
                </span>
              </span>
            </div>

            {hasChartData && (
              <div className="adm-chart__summary-pills">
                <span className="adm-chart__summary-pill">
                  <strong>{totalChartMk.toLocaleString('id-ID')}</strong> MK
                </span>
                <span className="adm-chart__summary-pill">
                  <strong>{totalChartSks.toLocaleString('id-ID')}</strong> SKS
                </span>
              </div>
            )}
          </div>

          {!hasChartData ? (
            <div className="adm-chart-empty" role="status">
              <div className="adm-chart-empty__icon" aria-hidden="true">
                <BarChart2 size={22} strokeWidth={2} />
              </div>
              <p className="adm-chart-empty__title">
                Belum ada data jadwal mata kuliah
              </p>
              <p className="adm-chart-empty__desc">
                Unggah berkas mata kuliah atau jalankan generator jadwal di
                Penjadwalan &amp; Mind Mapping untuk melihat distribusi MK &amp;
                SKS per prodi.
              </p>
              <Link to="/admin/integrator" className="adm-chart-empty__cta">
                <span>Buka Integrator Jadwal</span>
                <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div
              className="adm-chart"
              role="img"
              aria-label="Grafik Distribusi Jadwal dan SKS per Prodi"
            >
              <div className="adm-chart__y-axis" aria-hidden="true">
                {chartYTicks.map((tick) => (
                  <span key={tick}>{tick}</span>
                ))}
              </div>

              <div className="adm-chart__plot">
                <div className="adm-chart__gridlines" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>

                <div className="adm-chart__bars-row">
                  {prodiChartData.map((datum) => {
                    const primaryVal =
                      analyticsMetric === 'mk'
                        ? datum.scheduledMk
                        : datum.scheduledSks;
                    const secondaryVal =
                      analyticsMetric === 'mk'
                        ? datum.parkedMk
                        : datum.parkedSks;
                    const hPrimary =
                      primaryVal === 0
                        ? 0
                        : Math.max(
                            6,
                            Math.min(
                              100,
                              Math.round((primaryVal / chartAxisMax) * 100),
                            ),
                          );
                    const hSecondary =
                      secondaryVal === 0
                        ? 0
                        : Math.max(
                            6,
                            Math.min(
                              100,
                              Math.round((secondaryVal / chartAxisMax) * 100),
                            ),
                          );
                    return (
                      <div
                        key={datum.prodi}
                        className="adm-chart__month-col"
                        title={`${datum.prodi}: ${datum.scheduledMk} MK terjadwal, ${datum.parkedMk} MK diparkir • Total ${datum.totalSks} SKS (${datum.scheduledSks} terjadwal, ${datum.parkedSks} diparkir)`}
                      >
                        <div className="adm-chart__bar-group">
                          <div className="adm-chart__bar-slot">
                            {primaryVal > 0 && (
                              <span className="adm-chart__bar-val adm-chart__bar-val--primary">
                                {primaryVal}
                              </span>
                            )}
                            <span
                              className="adm-chart__bar adm-chart__bar--primary"
                              style={{ height: `${hPrimary}%` }}
                            />
                          </div>
                          <div className="adm-chart__bar-slot">
                            {secondaryVal > 0 && (
                              <span className="adm-chart__bar-val adm-chart__bar-val--secondary">
                                {secondaryVal}
                              </span>
                            )}
                            <span
                              className="adm-chart__bar adm-chart__bar--secondary"
                              style={{ height: `${hSecondary}%` }}
                            />
                          </div>
                        </div>
                        <div className="adm-chart__x-meta">
                          <span className="adm-chart__month-label">
                            {datum.prodi}
                          </span>
                          <span className="adm-chart__month-sublabel">
                            {analyticsMetric === 'mk'
                              ? `${datum.totalSks} SKS`
                              : `${datum.totalMk} MK`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        <section
          className="adm-card adm-pending-card"
          aria-label="Persetujuan Tertunda"
        >
          <div className="adm-card__header">
            <div className="adm-card__title-group">
              <Clock
                size={19}
                strokeWidth={2.1}
                className="adm-card__title-icon"
                aria-hidden="true"
              />
              <h3 className="adm-card__title">Persetujuan Tertunda</h3>
            </div>
            <Link to="/admin/persetujuan-jadwal" className="adm-link-arrow">
              <span>Lihat Semua</span>
              <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
            </Link>
          </div>

          <div className="adm-pending-list">
            {DEFAULT_PENDING_APPROVALS.map((item) => (
              <Link key={item.id} to={item.to} className="adm-pending-item">
                <div className="adm-pending-item__icon" aria-hidden="true">
                  <item.Icon size={18} strokeWidth={1.9} />
                </div>
                <div className="adm-pending-item__info">
                  <div className="adm-pending-item__title">{item.title}</div>
                  <div className="adm-pending-item__meta">{item.meta}</div>
                </div>
                <span className="adm-status-pill adm-status-pill--info">
                  {item.statusLabel}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Row 3: Manajemen Data Table */}
      <section className="adm-card adm-data-card" aria-label="Manajemen Data">
        <div className="adm-card__header adm-data-card__header">
          <div className="adm-card__title-group">
            <Folder
              size={19}
              strokeWidth={2}
              fill="currentColor"
              className="adm-card__title-icon"
              aria-hidden="true"
            />
            <h3 className="adm-card__title">Manajemen Data</h3>
          </div>

          <div className="adm-data-card__actions">
            <div className="adm-select-pill adm-select-pill--with-icon">
              <Filter
                size={14}
                strokeWidth={2}
                className="adm-select-pill__lead-icon"
                aria-hidden="true"
              />
              <select
                aria-label="Filter Kategori Data"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="adm-select-pill__native"
              >
                <option value="Semua Data">Semua Data</option>
                <option value="Akademik">Akademik</option>
                <option value="Sarana">Sarana</option>
                <option value="Ormawa">Ormawa</option>
              </select>
              <ChevronDown
                size={14}
                strokeWidth={2.2}
                className="adm-select-pill__chevron"
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              className="adm-export-btn"
              onClick={handleExportCsv}
            >
              <Download size={14} strokeWidth={2.1} aria-hidden="true" />
              <span>Export</span>
              <ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Judul</th>
                <th>Kategori</th>
                <th>Pengusul</th>
                <th>Tanggal</th>
                <th>Status</th>
                <th className="adm-table__th-action">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, index) => (
                <tr key={row.id}>
                  <td className="adm-table__no">{index + 1}</td>
                  <td className="adm-table__title">{row.title}</td>
                  <td>{row.category}</td>
                  <td>{row.proposer}</td>
                  <td className="adm-table__date">{row.date}</td>
                  <td>
                    <span
                      className={`adm-status-pill ${
                        row.status === 'Disetujui'
                          ? 'adm-status-pill--approved'
                          : row.status === 'Diproses'
                            ? 'adm-status-pill--processing'
                            : 'adm-status-pill--pending'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="adm-table__action">
                    <Link
                      to={row.to}
                      className="adm-more-btn"
                      aria-label={`Detail ${row.title}`}
                      title={`Lihat ${row.title}`}
                    >
                      <MoreHorizontal
                        size={16}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Row 4: Bottom Summary Cards */}
      <div className="adm-bottom-cards">
        <section
          className="adm-card adm-summary-card"
          aria-label="Pengajuan Ormawa Terbaru"
        >
          <div className="adm-summary-card__left">
            <div className="adm-summary-card__icon" aria-hidden="true">
              <Megaphone size={20} strokeWidth={1.9} />
            </div>
            <div>
              <h3 className="adm-summary-card__title">
                Pengajuan Ormawa Terbaru
              </h3>
              <p className="adm-summary-card__desc">
                Data langsung dari alur pengajuan ruangan &amp; barang Ormawa.
              </p>
            </div>
          </div>

          <Link to="/admin/peminjaman-ruangan" className="adm-link-arrow">
            <span>Kelola Semua</span>
            <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        </section>

        <section
          className="adm-card adm-summary-card"
          aria-label="Status Integrasi Jadwal"
        >
          <div className="adm-summary-card__left">
            <div className="adm-summary-card__icon" aria-hidden="true">
              <Link2 size={20} strokeWidth={1.9} />
            </div>
            <div>
              <h3 className="adm-summary-card__title">Integrasi Sistem</h3>
              <p className="adm-summary-card__desc">
                Sinkronisasi Jadwal &amp; Peminjaman
              </p>
            </div>
          </div>

          <span className="adm-active-pill">
            <span>Aktif</span>
            <span className="adm-active-pill__dot" aria-hidden="true" />
          </span>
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
      count: scheduleChangesQuery.isLoading
        ? '...'
        : String(pendingChangesCount),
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

  return <SuperAdminDashboard />;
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
