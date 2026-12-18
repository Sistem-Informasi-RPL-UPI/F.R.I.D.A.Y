import { EmptyState, ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart2,
  Building2,
  Calendar,
  ChevronDown,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Filter,
  Folder,
  Link2,
  Megaphone,
  MoreHorizontal,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatIsoDateId } from '../../../shared/campus-map';
import {
  matchesProdiFilter,
  useJadwalDosen,
  useJadwalCourses,
  useJadwalRooms,
} from '../../../shared/jadwal';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoans,
} from '../api/adminRoomLoansApi';
import {
  ADMIN_SCHEDULE_QUERY_KEYS,
  fetchAdminScheduleChanges,
} from '../api/adminScheduleChangesApi';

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

export function SuperAdminDashboard() {
  const { dosenList } = useJadwalDosen();
  const { readyCourses, scheduledCourses, parkedCourses } = useJadwalCourses();
  const { rooms } = useJadwalRooms();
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
        : scheduleChangesQuery.isError
          ? '—'
          : String(pendingChangesCount),
      subtext: scheduleChangesQuery.isError
        ? 'Pengajuan PJ'
        : `${changes.length} total pengajuan PJ`,
      Icon: FileCheck2,
      iconBg: '#e9efff',
      iconColor: '#0038f5',
    },
    {
      id: 'pengajuan-ormawa',
      count: roomLoansQuery.isLoading
        ? '...'
        : roomLoansQuery.isError
          ? '—'
          : String(activeLoans.length),
      subtext: roomLoansQuery.isError
        ? 'Pengajuan Ormawa aktif'
        : `${pendingVerifyCount} menunggu verifikasi arsip`,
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

      {scheduleChangesQuery.isError && (
        <ErrorState
          title="Pengajuan perubahan jadwal gagal dimuat"
          onRetry={() => void scheduleChangesQuery.refetch()}
          isRetrying={scheduleChangesQuery.isFetching}
        />
      )}
      {roomLoansQuery.isError && (
        <ErrorState
          title="Peminjaman ruangan gagal dimuat"
          onRetry={() => void roomLoansQuery.refetch()}
          isRetrying={roomLoansQuery.isFetching}
        />
      )}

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
            <EmptyState
              title="Belum ada data jadwal mata kuliah"
              description="Unggah data mata kuliah atau jalankan generator untuk melihat distribusi SKS per prodi."
              action={
                <Link
                  to="/admin/integrator"
                  className="ds-btn ds-btn--link min-h-11 text-primary underline"
                >
                  Buka Integrator Jadwal
                </Link>
              }
            />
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
