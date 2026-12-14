import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileText,
  Inbox,
  Loader2,
  PlusCircle,
  Repeat,
  RotateCcw,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import { getTodayIsoDate } from '../../../shared/campus-map';
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';
import {
  cancelScheduleChange,
  fetchMyScheduleChanges,
  PJ_QUERY_KEYS,
  type ScheduleChangeItem,
} from '../api/pjApi';
import { PjNotificationPanel } from '../components/PjNotificationPanel';
import {
  formatIsoDateId,
  getScheduleChangeStatusMeta,
} from '../utils/scheduleSlotHelpers';

const NOTIF_FILTER_TYPES = ['schedule_change', 'schedule_run'] as const;

const ALL_FILTER_VALUE = '__all__';

const STATUS_FILTER_OPTIONS = [
  { value: ALL_FILTER_VALUE, label: 'Semua Status' },
  { value: 'approved', label: 'Aktif / Disetujui' },
  { value: 'cancelled', label: 'Dibatalkan' },
] as const;

const STATUS_FILTER_LABELS: Record<string, string> = Object.fromEntries(
  STATUS_FILTER_OPTIONS.map((opt) => [opt.value, opt.label]),
);

const TYPE_FILTER_OPTIONS = [
  { value: ALL_FILTER_VALUE, label: 'Semua Tipe' },
  { value: 'temporary', label: 'Pindah Sementara' },
  { value: 'permanent', label: 'Pindah Permanen' },
] as const;

const TYPE_FILTER_LABELS: Record<string, string> = Object.fromEntries(
  TYPE_FILTER_OPTIONS.map((opt) => [opt.value, opt.label]),
);

export function PjHistoryPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [cancelTarget, setCancelTarget] = useState<ScheduleChangeItem | null>(
    null,
  );
  const todayIso = getTodayIsoDate();

  const historyQuery = useQuery({
    queryKey: [...PJ_QUERY_KEYS.scheduleChanges, statusFilter, typeFilter],
    queryFn: () =>
      fetchMyScheduleChanges({
        status: statusFilter || undefined,
        change_type: typeFilter || undefined,
      }),
  });

  const changes = useMemo(() => historyQuery.data ?? [], [historyQuery.data]);

  const kpiCounts = useMemo(() => {
    let approved = 0;
    let permanent = 0;
    let cancelled = 0;
    for (const item of changes) {
      if (item.status === 'approved') approved += 1;
      if (item.status === 'approved' && item.change_type === 'permanent') {
        permanent += 1;
      }
      if (item.status === 'cancelled') cancelled += 1;
    }
    return {
      total: changes.length,
      approved,
      permanent,
      cancelled,
    };
  }, [changes]);

  const cancelMutation = useMutation({
    mutationFn: (id: number) => cancelScheduleChange(id),
    onSuccess: () => {
      toast.success('Pindah sementara berhasil dibatalkan dan slot dilepas.');
      setCancelTarget(null);
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.scheduleChanges,
      });
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.mySchedules,
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal membatalkan perubahan jadwal.';
      toast.error(msg);
    },
  });

  return (
    <div className="pj-page">
      <div className="pj-toolbar-row">
        <p className="pj-page-subtitle">
          Pantau riwayat perpindahan jadwal permanen &amp; sementara yang
          diterapkan untuk kelas Anda.
        </p>
        <Link to="/pj/ruangan">
          <Button variant="primary" size="sm">
            <PlusCircle size={15} aria-hidden="true" />
            <span>Ajukan Perubahan Baru</span>
          </Button>
        </Link>
      </div>

      {/* KPI Ringkas */}
      <section className="pj-kpi-grid" aria-label="Ringkasan status perubahan">
        <div className="pj-kpi-card pj-kpi-card--primary">
          <div className="pj-kpi-card__head">
            <span className="pj-kpi-card__label">Total Ditampilkan</span>
            <span className="pj-kpi-card__icon" aria-hidden="true">
              <FileText size={16} />
            </span>
          </div>
          <span className="pj-kpi-card__value">{kpiCounts.total}</span>
        </div>
        <div className="pj-kpi-card pj-kpi-card--success">
          <div className="pj-kpi-card__head">
            <span className="pj-kpi-card__label">Aktif / Disetujui</span>
            <span className="pj-kpi-card__icon" aria-hidden="true">
              <CheckCircle2 size={16} />
            </span>
          </div>
          <span className="pj-kpi-card__value">{kpiCounts.approved}</span>
        </div>
        <div className="pj-kpi-card pj-kpi-card--primary">
          <div className="pj-kpi-card__head">
            <span className="pj-kpi-card__label">Pindah Permanen</span>
            <span className="pj-kpi-card__icon" aria-hidden="true">
              <Repeat size={16} />
            </span>
          </div>
          <span className="pj-kpi-card__value">{kpiCounts.permanent}</span>
        </div>
        <div className="pj-kpi-card pj-kpi-card--muted">
          <div className="pj-kpi-card__head">
            <span className="pj-kpi-card__label">Dibatalkan</span>
            <span className="pj-kpi-card__icon" aria-hidden="true">
              <Archive size={16} />
            </span>
          </div>
          <span className="pj-kpi-card__value">{kpiCounts.cancelled}</span>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="pj-filter-bar" aria-label="Filter riwayat perubahan">
        <div className="pj-filter-group">
          <div className="pj-filter-field">
            <label
              htmlFor="pj-history-status-filter"
              className="pj-filter-field__label"
            >
              Filter Status
            </label>
            <Select
              items={STATUS_FILTER_LABELS}
              value={statusFilter || ALL_FILTER_VALUE}
              onValueChange={(nextValue) =>
                setStatusFilter(
                  !nextValue || nextValue === ALL_FILTER_VALUE ? '' : nextValue,
                )
              }
            >
              <SelectTrigger
                id="pj-history-status-filter"
                aria-label="Filter Status"
                className="pj-select-trigger"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="pj-filter-field">
            <label
              htmlFor="pj-history-type-filter"
              className="pj-filter-field__label"
            >
              Filter Tipe Pengajuan
            </label>
            <Select
              items={TYPE_FILTER_LABELS}
              value={typeFilter || ALL_FILTER_VALUE}
              onValueChange={(nextValue) =>
                setTypeFilter(
                  !nextValue || nextValue === ALL_FILTER_VALUE ? '' : nextValue,
                )
              }
            >
              <SelectTrigger
                id="pj-history-type-filter"
                aria-label="Filter Tipe Pengajuan"
                className="pj-select-trigger"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPE_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {(statusFilter || typeFilter) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setStatusFilter('');
              setTypeFilter('');
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset Filter</span>
          </Button>
        )}
      </section>

      {/* Daftar Riwayat */}
      {historyQuery.isLoading ? (
        <Card>
          <div className="pj-loading-inline">
            <Loader2 size={18} className="pj-spin" aria-hidden="true" />
            <span>Memuat riwayat perubahan jadwal...</span>
          </div>
        </Card>
      ) : historyQuery.isError ? (
        <Alert tone="danger">
          Gagal memuat riwayat perubahan jadwal. Silakan coba lagi.
        </Alert>
      ) : changes.length === 0 ? (
        <Card>
          <div className="pj-empty-state">
            <span className="pj-empty-state__icon" aria-hidden="true">
              <Inbox size={20} />
            </span>
            <p className="pj-empty-state__text">
              Belum ada riwayat perubahan jadwal yang sesuai dengan filter.
            </p>
          </div>
        </Card>
      ) : (
        <div className="pj-history-list">
          {changes.map((item) => {
            const statusMeta = getScheduleChangeStatusMeta(item.status);
            const canCancelTemporary =
              item.status === 'pending' ||
              (item.status === 'approved' &&
                item.change_type === 'temporary' &&
                (!item.target_date || item.target_date >= todayIso));

            return (
              <article
                key={item.id}
                className="pj-history-card"
                data-testid={`pj-history-card-${item.id}`}
              >
                <div className="pj-history-card__header">
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--space-2)',
                    }}
                  >
                    <div className="pj-history-card__badges">
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      <Badge
                        tone={
                          item.change_type === 'permanent'
                            ? 'primary'
                            : 'accent'
                        }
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

                    <h4 className="pj-history-card__title">
                      <span className="pj-mono">
                        {item.course?.code ?? '-'}
                      </span>{' '}
                      — {item.course?.name ?? '-'}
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
                        Kelas {item.student_class?.name ?? '-'} •{' '}
                        {item.lecturer?.name ?? '-'} (NIP:{' '}
                        <span className="pj-mono">
                          {item.lecturer?.nip ?? '-'}
                        </span>
                        )
                      </span>
                    </div>
                  </div>

                  {canCancelTemporary && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setCancelTarget(item)}
                    >
                      <XCircle size={14} aria-hidden="true" />
                      <span>Batalkan Pindah</span>
                    </Button>
                  )}
                </div>

                {/* Slot Asal -> Slot Tujuan */}
                <div className="pj-slot-compare">
                  <div className="pj-slot-compare__box">
                    <span className="pj-slot-compare__label">Jadwal Asal</span>
                    <span className="pj-slot-compare__title">
                      {item.original_slot?.day_name ?? '-'},{' '}
                      <span className="pj-mono">
                        {item.original_slot?.start_time ?? '-'}–
                        {item.original_slot?.end_time ?? '-'}
                      </span>
                    </span>
                    <span className="pj-slot-compare__meta">
                      {item.original_slot?.room?.short_code ??
                        item.original_slot?.room?.code ??
                        '-'}{' '}
                      • {item.original_slot?.room?.name ?? '-'}
                    </span>
                  </div>

                  <div className="pj-slot-compare__arrow" aria-hidden="true">
                    <ArrowRight size={16} />
                  </div>

                  <div className="pj-slot-compare__box pj-slot-compare__box--target">
                    <span className="pj-slot-compare__label">
                      Jadwal Tujuan
                    </span>
                    <span className="pj-slot-compare__title">
                      {item.change_type === 'temporary' && item.target_date
                        ? `${item.target_day_name}, ${formatIsoDateId(item.target_date)}`
                        : `Setiap ${item.target_day_name}`}
                      ,{' '}
                      <span className="pj-mono">
                        {item.target_start_time}–{item.target_end_time}
                      </span>
                    </span>
                    <span className="pj-slot-compare__meta">
                      {item.target_room?.short_code ??
                        item.target_room?.code ??
                        '-'}{' '}
                      • {item.target_room?.name ?? '-'}
                    </span>
                  </div>
                </div>

                {/* Alasan & Catatan */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-1)',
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
                  {item.change_type === 'permanent' &&
                    item.status === 'approved' &&
                    item.effective_from && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--space-1)',
                        }}
                      >
                        <CalendarClock size={14} aria-hidden="true" />
                        <span>
                          Berlaku efektif:{' '}
                          {formatIsoDateId(item.effective_from)} s.d.{' '}
                          {formatIsoDateId(item.effective_until)}
                        </span>
                      </div>
                    )}
                </div>

                {item.is_from_archived_run && (
                  <Alert tone="info">
                    Perubahan ini berasal dari versi jadwal yang sudah
                    diarsipkan karena ada pengesahan jadwal baru pada periode
                    yang sama.
                  </Alert>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Notifikasi Terbaru */}
      <PjNotificationPanel
        title="Notifikasi Perubahan Jadwal"
        filterTypes={NOTIF_FILTER_TYPES}
      />

      {/* Dialog Konfirmasi Batalkan */}
      <Dialog
        open={cancelTarget !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !cancelMutation.isPending) {
            setCancelTarget(null);
          }
        }}
      >
        <DialogContent
          className="max-w-lg"
          showCloseButton={!cancelMutation.isPending}
        >
          <DialogHeader>
            <DialogTitle>Konfirmasi Pembatalan Pindah Sementara</DialogTitle>
            <DialogDescription>
              Pembatalan akan langsung melepas penempatan ruangan tujuan pada
              tanggal tersebut.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <Alert tone="warning">
              Anda akan membatalkan pindah sementara{' '}
              <strong>
                {cancelTarget.course?.code} ({cancelTarget.course?.name})
              </strong>{' '}
              ke ruang{' '}
              <strong>
                {cancelTarget.target_room?.short_code ??
                  cancelTarget.target_room?.code}
              </strong>{' '}
              pukul{' '}
              <span className="pj-mono">
                {cancelTarget.target_start_time}–{cancelTarget.target_end_time}
              </span>
              .
            </Alert>
          )}

          <div className="pj-dialog-footer">
            <Button
              variant="outline"
              size="md"
              disabled={cancelMutation.isPending}
              onClick={() => setCancelTarget(null)}
            >
              Kembali
            </Button>
            <Button
              variant="danger"
              size="md"
              disabled={cancelMutation.isPending}
              onClick={() => {
                if (cancelTarget) {
                  cancelMutation.mutate(cancelTarget.id);
                }
              }}
            >
              {cancelMutation.isPending && (
                <Loader2 size={15} className="pj-spin" aria-hidden="true" />
              )}
              <span>Ya, Batalkan Pindah</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
