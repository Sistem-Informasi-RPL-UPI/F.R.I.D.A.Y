import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  ArrowRight,
  Building2,
  CalendarClock,
  Loader2,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { RoomMappingBoard } from '../../../shared/campus-map';
import {
  Badge,
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../../shared/ui';
import {
  formatIsoDateId,
  getScheduleChangeStatusMeta,
  type ScheduleChangeItem,
} from '../../pj';
import {
  ADMIN_SCHEDULE_QUERY_KEYS,
  fetchAdminScheduleChanges,
  type AdminScheduleSortOrder,
} from '../api/adminScheduleChangesApi';
import '../styles/adminScheduleApprovals.css';

const ALL_VALUE = '__all__';

const ADMIN_STATUS_OPTIONS = [
  { value: ALL_VALUE, label: 'Semua Status' },
  { value: 'approved', label: 'Aktif / Disetujui' },
  { value: 'cancelled', label: 'Dibatalkan' },
] as const;

const ADMIN_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  ADMIN_STATUS_OPTIONS.map((o) => [o.value, o.label]),
);

const ADMIN_TYPE_OPTIONS = [
  { value: ALL_VALUE, label: 'Semua Tipe' },
  { value: 'temporary', label: 'Pindah Sementara' },
  { value: 'permanent', label: 'Pindah Permanen' },
] as const;

const ADMIN_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  ADMIN_TYPE_OPTIONS.map((o) => [o.value, o.label]),
);

const ADMIN_SORT_OPTIONS = [
  { value: 'newest', label: 'Perubahan Terbaru' },
  { value: 'oldest', label: 'Perubahan Terlama' },
] as const;

const ADMIN_SORT_LABELS: Record<string, string> = Object.fromEntries(
  ADMIN_SORT_OPTIONS.map((o) => [o.value, o.label]),
);

function AdminScheduleChangeCard({ item }: { item: ScheduleChangeItem }) {
  const statusMeta = getScheduleChangeStatusMeta(item.status);

  return (
    <article
      className="admin-sc-card"
      data-testid={`admin-change-card-${item.id}`}
    >
      <div className="admin-sc-card__top">
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
          }}
        >
          <div className="admin-sc-card__badges">
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <Badge
              tone={item.change_type === 'permanent' ? 'primary' : 'accent'}
            >
              {item.change_type === 'permanent'
                ? 'Pindah Permanen'
                : 'Pindah Sementara'}
            </Badge>
            {item.is_from_archived_run && (
              <Badge tone="secondary">
                <Archive
                  size={12}
                  style={{
                    display: 'inline',
                    verticalAlign: '-2px',
                    marginRight: '4px',
                  }}
                  aria-hidden="true"
                />
                Jadwal Terarsip
              </Badge>
            )}
          </div>

          <h4 style={{ margin: 0 }}>
            <span className="admin-sc-mono">{item.course?.code ?? '-'}</span> —{' '}
            {item.course?.name ?? '-'}
          </h4>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              flexWrap: 'wrap',
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            <UserCheck size={14} aria-hidden="true" />
            <span>
              PJ: <strong>{item.requester?.name ?? '-'}</strong> (NIM:{' '}
              <span className="admin-sc-mono">
                {item.requester?.nim_nip ?? '-'}
              </span>
              ) • Kelas <strong>{item.student_class?.name ?? '-'}</strong> •{' '}
              {item.lecturer?.name ?? '-'} (NIP:{' '}
              <span className="admin-sc-mono">{item.lecturer?.nip ?? '-'}</span>
              )
            </span>
          </div>
        </div>
      </div>

      {/* Slot Asal -> Slot Tujuan */}
      <div className="admin-sc-meta-grid">
        <div className="admin-sc-meta-item">
          <span className="admin-sc-meta-item__label">Jadwal Asal</span>
          <span className="admin-sc-meta-item__value">
            {item.original_slot?.day_name ?? '-'},{' '}
            <span className="admin-sc-mono">
              {item.original_slot?.start_time ?? '-'}–
              {item.original_slot?.end_time ?? '-'}
            </span>
          </span>
          <span
            style={{
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            {item.original_slot?.room?.short_code ??
              item.original_slot?.room?.code ??
              '-'}{' '}
            • {item.original_slot?.room?.name ?? '-'}
          </span>
        </div>

        <div
          className="admin-sc-meta-item"
          style={{ justifyContent: 'center', alignItems: 'center' }}
          aria-hidden="true"
        >
          <ArrowRight size={18} style={{ color: 'var(--color-primary)' }} />
        </div>

        <div className="admin-sc-meta-item">
          <span className="admin-sc-meta-item__label">Jadwal Tujuan</span>
          <span className="admin-sc-meta-item__value">
            {item.change_type === 'temporary' && item.target_date
              ? `${item.target_day_name}, ${formatIsoDateId(item.target_date)}`
              : `Setiap ${item.target_day_name}`}
            ,{' '}
            <span className="admin-sc-mono">
              {item.target_start_time}–{item.target_end_time}
            </span>
          </span>
          <span
            style={{
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            {item.target_room?.short_code ?? item.target_room?.code ?? '-'} •{' '}
            {item.target_room?.name ?? '-'}
          </span>
        </div>
      </div>

      <div
        style={{
          fontSize: 'var(--text-body-sm-size)',
          color: 'var(--color-ink-secondary)',
        }}
      >
        {item.reason && (
          <div>
            <strong style={{ color: 'var(--color-ink-primary)' }}>
              Alasan:
            </strong>{' '}
            {item.reason}
          </div>
        )}
        {item.notes && (
          <div>
            <strong style={{ color: 'var(--color-ink-primary)' }}>
              Catatan:
            </strong>{' '}
            {item.notes}
          </div>
        )}
        {item.change_type === 'permanent' && item.effective_from && (
          <div>
            Berlaku efektif:{' '}
            <strong>{formatIsoDateId(item.effective_from)}</strong> s.d.{' '}
            <strong>{formatIsoDateId(item.effective_until)}</strong>
          </div>
        )}
      </div>
    </article>
  );
}

export function AdminScheduleApprovalsPage() {
  const [changeStatusFilter, setChangeStatusFilter] = useState<string>('');
  const [changeTypeFilter, setChangeTypeFilter] = useState<string>('');
  const [changeSort, setChangeSort] =
    useState<AdminScheduleSortOrder>('newest');

  const changesQuery = useQuery({
    queryKey: ADMIN_SCHEDULE_QUERY_KEYS.scheduleChanges(
      false,
      changeStatusFilter,
      changeTypeFilter,
      changeSort,
    ),
    queryFn: () =>
      fetchAdminScheduleChanges({
        status: changeStatusFilter || undefined,
        change_type: changeTypeFilter || undefined,
        is_merge_request: false,
        sort: changeSort,
      }),
  });

  const changeList = useMemo(
    () => changesQuery.data ?? [],
    [changesQuery.data],
  );

  const kpi = useMemo(
    () => ({
      total: changeList.length,
      permanent: changeList.filter(
        (i) => i.change_type === 'permanent' && i.status === 'approved',
      ).length,
      temporary: changeList.filter(
        (i) => i.change_type === 'temporary' && i.status === 'approved',
      ).length,
    }),
    [changeList],
  );

  return (
    <div className="admin-sc-page">
      <header className="admin-sc-header">
        <div>
          <span className="admin-sc-header__eyebrow">
            MONITORING PERUBAHAN JADWAL PJ
          </span>
          <h3 className="admin-sc-header__title">
            Monitoring Perubahan Jadwal Kelas
          </h3>
          <p className="admin-sc-header__desc">
            Pantau riwayat perpindahan jadwal kelas (permanen maupun sementara)
            yang diterapkan langsung oleh PJ Mata Kuliah serta okupansi ruangan
            terkini.
          </p>
        </div>
      </header>

      {/* KPI Strip */}
      <section
        className="admin-sc-kpi-grid"
        aria-label="Ringkasan perubahan jadwal PJ"
      >
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">Total Ditampilkan</span>
          <span className="admin-sc-kpi-card__value">{kpi.total}</span>
        </div>
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">
            Pindah Permanen Aktif
          </span>
          <span className="admin-sc-kpi-card__value">{kpi.permanent}</span>
        </div>
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">
            Pindah Sementara Aktif
          </span>
          <span className="admin-sc-kpi-card__value">{kpi.temporary}</span>
        </div>
      </section>

      <Tabs defaultValue="schedule-changes">
        <TabsList
          className="admin-sc-tabs-list"
          aria-label="Kategori monitoring jadwal"
        >
          <TabsTrigger
            value="schedule-changes"
            className="admin-sc-tab-trigger"
          >
            <CalendarClock size={16} aria-hidden="true" />
            <span>Riwayat Perubahan Jadwal ({kpi.total})</span>
          </TabsTrigger>
          <TabsTrigger value="room-mapping" className="admin-sc-tab-trigger">
            <Building2 size={16} aria-hidden="true" />
            <span>Denah &amp; Okupansi Ruangan</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Riwayat Perubahan Jadwal */}
        <TabsContent value="schedule-changes" className="admin-sc-tab-panel">
          <div className="admin-sc-filter-bar">
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
            >
              <label
                htmlFor="admin-change-status-filter"
                style={{
                  fontSize: 'var(--text-body-sm-size)',
                  fontWeight: 600,
                  color: 'var(--color-ink-secondary)',
                }}
              >
                Filter Status
              </label>
              <Select
                items={ADMIN_STATUS_LABELS}
                value={changeStatusFilter || ALL_VALUE}
                onValueChange={(nextVal) =>
                  setChangeStatusFilter(
                    !nextVal || nextVal === ALL_VALUE ? '' : nextVal,
                  )
                }
              >
                <SelectTrigger
                  id="admin-change-status-filter"
                  aria-label="Filter Status"
                  className="min-h-10 min-w-[180px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADMIN_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
            >
              <label
                htmlFor="admin-change-type-filter"
                style={{
                  fontSize: 'var(--text-body-sm-size)',
                  fontWeight: 600,
                  color: 'var(--color-ink-secondary)',
                }}
              >
                Filter Tipe
              </label>
              <Select
                items={ADMIN_TYPE_LABELS}
                value={changeTypeFilter || ALL_VALUE}
                onValueChange={(nextVal) =>
                  setChangeTypeFilter(
                    !nextVal || nextVal === ALL_VALUE ? '' : nextVal,
                  )
                }
              >
                <SelectTrigger
                  id="admin-change-type-filter"
                  aria-label="Filter Tipe"
                  className="min-h-10 min-w-[180px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADMIN_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
            >
              <label
                htmlFor="admin-change-sort-filter"
                style={{
                  fontSize: 'var(--text-body-sm-size)',
                  fontWeight: 600,
                  color: 'var(--color-ink-secondary)',
                }}
              >
                Urutkan
              </label>
              <Select
                items={ADMIN_SORT_LABELS}
                value={changeSort}
                onValueChange={(nextVal) => {
                  if (nextVal === 'newest' || nextVal === 'oldest') {
                    setChangeSort(nextVal);
                  }
                }}
              >
                <SelectTrigger
                  id="admin-change-sort-filter"
                  aria-label="Urutkan"
                  className="min-h-10 min-w-[190px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADMIN_SORT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {changesQuery.isLoading ? (
            <Card>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                }}
              >
                <Loader2
                  size={18}
                  className="admin-sc-spin"
                  aria-hidden="true"
                />
                <span>Memuat riwayat perubahan jadwal...</span>
              </div>
            </Card>
          ) : changeList.length === 0 ? (
            <Card>
              <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                Belum ada riwayat perubahan jadwal pada filter ini.
              </p>
            </Card>
          ) : (
            <div className="admin-sc-queue-list">
              {changeList.map((item) => (
                <AdminScheduleChangeCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Pemetaan Visual & Okupansi Ruangan */}
        <TabsContent value="room-mapping" className="admin-sc-tab-panel">
          <RoomMappingBoard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
