import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Inbox,
  Loader2,
  MapPin,
  MessageSquareText,
  PlusCircle,
  RotateCcw,
  ShieldAlert,
  StickyNote,
  Users,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import {
  Alert,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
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
  formatIsoDateTimeId,
  getEffectiveScheduleChangeStatus,
  getScheduleChangeStatusMeta,
  needsOfflineAcademicConfirmation,
} from '../utils/scheduleSlotHelpers';

const NOTIF_FILTER_TYPES = ['schedule_change', 'schedule_run'] as const;

const ALL_FILTER_VALUE = '__all__';

const STATUS_FILTER_OPTIONS = [
  { value: ALL_FILTER_VALUE, label: 'Semua Status' },
  { value: 'pending', label: 'Menunggu ACC' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'cancelled', label: 'Dibatalkan' },
  { value: 'expired', label: 'Kedaluwarsa' },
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
  const [nowMs] = useState(() => Date.now());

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
    let pending = 0;
    let approved = 0;
    let ended = 0;
    for (const item of changes) {
      const effectiveStatus = getEffectiveScheduleChangeStatus(item, nowMs);
      if (effectiveStatus === 'pending') pending += 1;
      else if (effectiveStatus === 'approved') approved += 1;
      else ended += 1;
    }
    return {
      total: changes.length,
      pending,
      approved,
      ended,
    };
  }, [changes, nowMs]);

  const cancelMutation = useMutation({
    mutationFn: (id: number) => cancelScheduleChange(id),
    onSuccess: () => {
      toast.success(
        'Pengajuan perubahan jadwal berhasil dibatalkan dan slot dilepas.',
      );
      setCancelTarget(null);
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.scheduleChanges,
      });
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.mySchedules,
      });
      void queryClient.invalidateQueries({
        queryKey: ['pj', 'room-availability'],
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal membatalkan pengajuan perubahan jadwal.';
      toast.error(msg);
    },
  });

  return (
    <div className="pj-page">
      <div className="pj-toolbar-row">
        <p className="pj-page-subtitle">
          Pantau status pengajuan perpindahan jadwal permanen &amp; sementara
          yang diajukan untuk kelas Anda.
        </p>
        <Link to="/pj/ruangan">
          <Button variant="primary" size="sm">
            <PlusCircle size={15} aria-hidden="true" />
            <span>Ajukan Perubahan Baru</span>
          </Button>
        </Link>
      </div>

      {/* KPI Ringkas */}
      <section className="pj-kpi-grid" aria-label="Ringkasan status pengajuan">
        <div className="pj-kpi-card pj-kpi-card--primary">
          <div className="pj-kpi-card__head">
            <span className="pj-kpi-card__label">Total Pengajuan</span>
            <span className="pj-kpi-card__icon" aria-hidden="true">
              <FileText size={16} />
            </span>
          </div>
          <span className="pj-kpi-card__value">{kpiCounts.total}</span>
        </div>
        <div className="pj-kpi-card pj-kpi-card--accent">
          <div className="pj-kpi-card__head">
            <span className="pj-kpi-card__label">Menunggu ACC</span>
            <span className="pj-kpi-card__icon" aria-hidden="true">
              <Clock size={16} />
            </span>
          </div>
          <span className="pj-kpi-card__value">{kpiCounts.pending}</span>
        </div>
        <div className="pj-kpi-card pj-kpi-card--success">
          <div className="pj-kpi-card__head">
            <span className="pj-kpi-card__label">Disetujui</span>
            <span className="pj-kpi-card__icon" aria-hidden="true">
              <CheckCircle2 size={16} />
            </span>
          </div>
          <span className="pj-kpi-card__value">{kpiCounts.approved}</span>
        </div>
        <div className="pj-kpi-card pj-kpi-card--muted">
          <div className="pj-kpi-card__head">
            <span className="pj-kpi-card__label">Ditolak / Batal</span>
            <span className="pj-kpi-card__icon" aria-hidden="true">
              <Archive size={16} />
            </span>
          </div>
          <span className="pj-kpi-card__value">{kpiCounts.ended}</span>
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
            const effectiveStatus = getEffectiveScheduleChangeStatus(
              item,
              nowMs,
            );
            const statusMeta = getScheduleChangeStatusMeta(effectiveStatus);
            const canCancel = effectiveStatus === 'pending';
            const showThreeDayWarning = needsOfflineAcademicConfirmation(
              item,
              nowMs,
            );

            return (
              <article
                key={item.id}
                className="pj-history-card"
                data-testid={`pj-history-card-${item.id}`}
              >
                <div className="pj-history-card__header">
                  <div className="pj-history-card__identity">
                    <div className="pj-history-card__title-row">
                      <span className="pj-history-card__code pj-mono">
                        {item.course?.code ?? '-'}
                      </span>
                      <h4 className="pj-history-card__title">
                        {item.course?.name ?? '-'}
                      </h4>
                    </div>
                    <div className="pj-history-card__meta-row">
                      <span className="pj-history-card__meta-chip">
                        <Users size={13} aria-hidden="true" />
                        <span>Kelas {item.student_class?.name ?? '-'}</span>
                      </span>
                      <span
                        className="pj-history-card__meta-sep"
                        aria-hidden="true"
                      >
                        •
                      </span>
                      <span className="pj-history-card__meta-chip">
                        <GraduationCap size={13} aria-hidden="true" />
                        <span>
                          {item.lecturer?.name ?? '-'} (NIP:{' '}
                          <span className="pj-mono">
                            {item.lecturer?.nip ?? '-'}
                          </span>
                          )
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="pj-history-card__right">
                    <div className="pj-history-card__badges">
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      <Badge
                        tone={
                          item.change_type === 'permanent'
                            ? 'primary'
                            : 'secondary'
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
                  </div>
                </div>

                {/* Slot Asal -> Slot Tujuan */}
                <div className="pj-slot-compare">
                  <div className="pj-slot-compare__box">
                    <span className="pj-slot-compare__label">Jadwal Asal</span>
                    <div className="pj-slot-compare__row">
                      <Clock size={14} aria-hidden="true" />
                      <span className="pj-slot-compare__title">
                        {item.original_slot?.day_name ?? '-'},{' '}
                        <span className="pj-mono">
                          {item.original_slot?.start_time ?? '-'}–
                          {item.original_slot?.end_time ?? '-'}
                        </span>
                      </span>
                    </div>
                    <div className="pj-slot-compare__row">
                      <MapPin size={14} aria-hidden="true" />
                      <span className="pj-slot-compare__meta">
                        <strong className="pj-mono">
                          {item.original_slot?.room?.short_code ??
                            item.original_slot?.room?.code ??
                            '-'}
                        </strong>{' '}
                        • {item.original_slot?.room?.name ?? '-'}
                      </span>
                    </div>
                  </div>

                  <div className="pj-slot-compare__arrow" aria-hidden="true">
                    <ArrowRight size={16} />
                  </div>

                  <div className="pj-slot-compare__box pj-slot-compare__box--target">
                    <span className="pj-slot-compare__label">
                      Jadwal Tujuan
                    </span>
                    <div className="pj-slot-compare__row">
                      <Calendar size={14} aria-hidden="true" />
                      <span className="pj-slot-compare__title">
                        {item.change_type === 'temporary' && item.target_date
                          ? `${item.target_day_name}, ${formatIsoDateId(item.target_date)}`
                          : `Setiap ${item.target_day_name}`}
                        ,{' '}
                        <span className="pj-mono">
                          {item.target_start_time}–{item.target_end_time}
                        </span>
                      </span>
                    </div>
                    <div className="pj-slot-compare__row">
                      <MapPin size={14} aria-hidden="true" />
                      <span className="pj-slot-compare__meta">
                        <strong className="pj-mono">
                          {item.target_room?.short_code ??
                            item.target_room?.code ??
                            '-'}
                        </strong>{' '}
                        • {item.target_room?.name ?? '-'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Alasan, Catatan & Aksi */}
                {(item.reason ||
                  item.notes ||
                  (item.change_type === 'permanent' &&
                    item.status === 'approved' &&
                    item.effective_from) ||
                  canCancel) && (
                  <div className="pj-history-card__footer">
                    {(item.reason ||
                      item.notes ||
                      (item.change_type === 'permanent' &&
                        item.status === 'approved' &&
                        item.effective_from)) && (
                      <div className="pj-history-card__notes">
                        {item.reason && (
                          <div className="pj-history-card__note-item">
                            <MessageSquareText size={14} aria-hidden="true" />
                            <span>
                              <strong>Alasan:</strong> {item.reason}
                            </span>
                          </div>
                        )}
                        {item.notes && (
                          <div className="pj-history-card__note-item">
                            <StickyNote size={14} aria-hidden="true" />
                            <span>
                              <strong>Catatan:</strong> {item.notes}
                            </span>
                          </div>
                        )}
                        {item.change_type === 'permanent' &&
                          item.status === 'approved' &&
                          item.effective_from && (
                            <div className="pj-history-card__note-item">
                              <CalendarClock size={14} aria-hidden="true" />
                              <span>
                                <strong>Berlaku efektif:</strong>{' '}
                                {formatIsoDateId(item.effective_from)} s.d.{' '}
                                {formatIsoDateId(item.effective_until)}
                              </span>
                            </div>
                          )}
                      </div>
                    )}

                    {canCancel && (
                      <div className="pj-history-card__actions">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setCancelTarget(item)}
                        >
                          <XCircle size={14} aria-hidden="true" />
                          <span>Batalkan Pengajuan</span>
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {effectiveStatus === 'expired' ? (
                  <Alert tone="danger" role="alert" className="mt-1">
                    <AlertTriangle aria-hidden="true" />
                    <span>
                      Pengajuan ini telah kedaluwarsa karena belum disetujui
                      Admin hingga melewati tanggal dan jam tujuan yang dipilih.
                      Silakan datang langsung (offline) ke bagian Akademik untuk
                      konfirmasi atau ajukan ulang perubahan jadwal.
                    </span>
                  </Alert>
                ) : showThreeDayWarning ? (
                  <Alert tone="warning" role="alert" className="mt-1">
                    <AlertTriangle aria-hidden="true" />
                    <span>
                      Pengajuan ini belum disetujui Admin dalam jangka waktu 3
                      hari. Harap segera datang langsung (offline) ke bagian
                      Akademik supaya segera di-ACC sebelum tenggat{' '}
                      {item.expires_at ? (
                        <strong>{formatIsoDateTimeId(item.expires_at)}</strong>
                      ) : (
                        'jadwal dimulai'
                      )}
                      .
                    </span>
                  </Alert>
                ) : (
                  effectiveStatus === 'pending' &&
                  item.expires_at && (
                    <Alert tone="warning" className="mt-1">
                      <Clock aria-hidden="true" />
                      <span>
                        Tenggat ACC hingga{' '}
                        <strong>{formatIsoDateTimeId(item.expires_at)}</strong>{' '}
                        (otomatis kedaluwarsa jika melewati tanggal dan jam
                        mulai tujuan tanpa ACC Admin).
                      </span>
                    </Alert>
                  )
                )}

                {item.status === 'rejected' && item.rejection_reason && (
                  <Alert tone="danger" className="mt-1">
                    <ShieldAlert aria-hidden="true" />
                    <span>Alasan penolakan: {item.rejection_reason}</span>
                  </Alert>
                )}

                {item.is_from_archived_run && (
                  <Alert tone="info" className="mt-1">
                    <Archive aria-hidden="true" />
                    <span>
                      Perubahan ini berasal dari versi jadwal yang sudah
                      diarsipkan karena ada pengesahan jadwal baru pada periode
                      yang sama.
                    </span>
                  </Alert>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Notifikasi Terbaru */}
      <PjNotificationPanel
        title="Notifikasi Pengajuan & Jadwal"
        filterTypes={NOTIF_FILTER_TYPES}
      />

      {/* Dialog Konfirmasi Batalkan */}
      <AlertDialog
        open={cancelTarget !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !cancelMutation.isPending) {
            setCancelTarget(null);
          }
        }}
      >
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Pembatalan Pengajuan</AlertDialogTitle>
            <AlertDialogDescription>
              Pembatalan hanya dapat dilakukan selama pengajuan masih menunggu
              persetujuan admin dan akan langsung melepas reservasi sementara
              slot tujuan.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {cancelTarget && (
            <Alert tone="warning">
              Anda akan membatalkan pengajuan{' '}
              {cancelTarget.change_type === 'permanent'
                ? 'pindah permanen'
                : 'pindah sementara'}{' '}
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

          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={cancelMutation.isPending}
              onClick={() => setCancelTarget(null)}
            >
              Kembali
            </AlertDialogCancel>
            <Button
              variant="destructive"
              size="sm"
              isLoading={cancelMutation.isPending}
              onClick={() => {
                if (cancelTarget) {
                  cancelMutation.mutate(cancelTarget.id);
                }
              }}
            >
              Ya, Batalkan Pengajuan
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
