import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowRight,
  CalendarClock,
  Clock,
  GitMerge,
  Loader2,
  PlusCircle,
  ShieldAlert,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import { Alert, Badge, Button, Card } from '../../../shared/ui';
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
  getHostPjStatusMeta,
  getScheduleChangeStatusMeta,
} from '../utils/scheduleSlotHelpers';

const NOTIF_FILTER_TYPES = ['schedule_change', 'schedule_run'] as const;

export function PjHistoryPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [cancelTarget, setCancelTarget] = useState<ScheduleChangeItem | null>(
    null,
  );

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
      if (item.status === 'pending') pending += 1;
      else if (item.status === 'approved') approved += 1;
      else ended += 1;
    }
    return {
      total: changes.length,
      pending,
      approved,
      ended,
    };
  }, [changes]);

  const cancelMutation = useMutation({
    mutationFn: (id: number) => cancelScheduleChange(id),
    onSuccess: () => {
      toast.success('Pengajuan perubahan jadwal berhasil dibatalkan.');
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
          : 'Gagal membatalkan pengajuan perubahan jadwal.';
      toast.error(msg);
    },
  });

  return (
    <div className="pj-page">
      <header className="pj-page-header">
        <div>
          <span className="pj-page-header__eyebrow">
            RIWAYAT PERUBAHAN JADWAL
          </span>
          <h3 className="pj-page-header__title">
            Riwayat &amp; Status Pengajuan
          </h3>
          <p className="pj-page-header__desc">
            Pantau status persetujuan pengajuan pindah jadwal sementara, pindah
            permanen, maupun penggabungan kelas. Anda dapat membatalkan
            pengajuan selama masih berstatus menunggu ACC.
          </p>
        </div>
        <Link to="/pj/ruangan">
          <Button variant="primary" size="md">
            <PlusCircle size={16} aria-hidden="true" />
            <span>Ajukan Perubahan Baru</span>
          </Button>
        </Link>
      </header>

      {/* KPI Ringkas */}
      <section className="pj-kpi-grid" aria-label="Ringkasan status pengajuan">
        <div className="pj-kpi-card">
          <span className="pj-kpi-card__label">Total Ditampilkan</span>
          <span className="pj-kpi-card__value">{kpiCounts.total}</span>
        </div>
        <div className="pj-kpi-card">
          <span className="pj-kpi-card__label">Menunggu ACC</span>
          <span className="pj-kpi-card__value">{kpiCounts.pending}</span>
        </div>
        <div className="pj-kpi-card">
          <span className="pj-kpi-card__label">Disetujui</span>
          <span className="pj-kpi-card__value">{kpiCounts.approved}</span>
        </div>
        <div className="pj-kpi-card">
          <span className="pj-kpi-card__label">
            Ditolak / Batal / Kedaluwarsa
          </span>
          <span className="pj-kpi-card__value">{kpiCounts.ended}</span>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="pj-filter-bar" aria-label="Filter riwayat pengajuan">
        <div className="pj-filter-group">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label
              htmlFor="pj-history-status-filter"
              style={{
                fontSize: 'var(--text-body-sm-size)',
                fontWeight: 600,
                color: 'var(--color-ink-secondary)',
              }}
            >
              Filter Status
            </label>
            <select
              id="pj-history-status-filter"
              className="pj-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Semua Status</option>
              <option value="pending">Menunggu ACC</option>
              <option value="approved">Disetujui</option>
              <option value="rejected">Ditolak</option>
              <option value="cancelled">Dibatalkan</option>
              <option value="expired">Kedaluwarsa</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label
              htmlFor="pj-history-type-filter"
              style={{
                fontSize: 'var(--text-body-sm-size)',
                fontWeight: 600,
                color: 'var(--color-ink-secondary)',
              }}
            >
              Filter Tipe Pengajuan
            </label>
            <select
              id="pj-history-type-filter"
              className="pj-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">Semua Tipe</option>
              <option value="temporary">Pindah Sementara</option>
              <option value="permanent">Pindah Permanen</option>
            </select>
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
            Reset Filter
          </Button>
        )}
      </section>

      {/* Daftar Riwayat */}
      {historyQuery.isLoading ? (
        <Card>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
            <Loader2 size={18} className="pj-spin" aria-hidden="true" />
            <span>Memuat riwayat pengajuan...</span>
          </div>
        </Card>
      ) : historyQuery.isError ? (
        <Alert tone="danger">
          Gagal memuat riwayat pengajuan perubahan jadwal. Silakan coba lagi.
        </Alert>
      ) : changes.length === 0 ? (
        <Card>
          <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
            Belum ada pengajuan perubahan jadwal yang sesuai dengan filter.
          </p>
        </Card>
      ) : (
        <div className="pj-history-list">
          {changes.map((item) => {
            const statusMeta = getScheduleChangeStatusMeta(item.status);
            const hostMeta = getHostPjStatusMeta(item.host_pj_status);
            const rejectionMsg =
              item.host_pj_rejection_reason ?? item.rejection_reason;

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
                            : 'secondary'
                        }
                      >
                        {item.change_type === 'permanent'
                          ? 'Pindah Permanen'
                          : 'Pindah Sementara'}
                      </Badge>
                      {item.is_merge_request && (
                        <Badge tone={hostMeta.tone}>
                          <GitMerge
                            size={12}
                            style={{
                              display: 'inline',
                              verticalAlign: '-2px',
                              marginRight: '4px',
                            }}
                            aria-hidden="true"
                          />
                          Gabung Kelas • {hostMeta.label}
                        </Badge>
                      )}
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

                  {item.status === 'pending' && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setCancelTarget(item)}
                    >
                      <XCircle size={14} aria-hidden="true" />
                      <span>Batalkan Pengajuan</span>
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
                  {item.is_merge_request && item.host_class && (
                    <div>
                      <strong style={{ color: 'var(--color-ink-primary)' }}>
                        Kelas Penghuni:
                      </strong>{' '}
                      Kelas {item.host_class.name}
                      {item.host_pj
                        ? ` (PJ: ${item.host_pj.name})`
                        : ' (Tanpa PJ terverifikasi)'}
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

                {item.status === 'pending' && item.expires_at && (
                  <Alert tone="warning">
                    <Clock
                      size={15}
                      style={{
                        display: 'inline',
                        verticalAlign: '-3px',
                        marginRight: '6px',
                      }}
                      aria-hidden="true"
                    />
                    Batas waktu persetujuan hingga{' '}
                    <strong>{formatIsoDateTimeId(item.expires_at)}</strong>.
                    Jika melewati tenggat, pengajuan otomatis kedaluwarsa.
                  </Alert>
                )}

                {item.status === 'rejected' && rejectionMsg && (
                  <Alert tone="danger">
                    <ShieldAlert
                      size={15}
                      style={{
                        display: 'inline',
                        verticalAlign: '-3px',
                        marginRight: '6px',
                      }}
                      aria-hidden="true"
                    />
                    Alasan penolakan: {rejectionMsg}
                  </Alert>
                )}

                {item.is_from_archived_run && (
                  <Alert tone="info">
                    Pengajuan ini berasal dari versi jadwal yang sudah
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
        title="Notifikasi Pengajuan & Jadwal"
        filterTypes={NOTIF_FILTER_TYPES}
      />

      {/* Dialog Konfirmasi Batalkan */}
      <Dialog.Root
        open={cancelTarget !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !cancelMutation.isPending) {
            setCancelTarget(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="pj-dialog-overlay" />
          <Dialog.Content className="pj-dialog-content">
            <div className="pj-dialog-header">
              <div>
                <Dialog.Title
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-heading)',
                    fontSize: 'var(--text-h6-size)',
                  }}
                >
                  Konfirmasi Pembatalan Pengajuan
                </Dialog.Title>
                <Dialog.Description
                  style={{
                    margin: 'var(--space-1) 0 0',
                    color: 'var(--color-ink-secondary)',
                    fontSize: 'var(--text-body-sm-size)',
                  }}
                >
                  Pengajuan yang dibatalkan akan langsung melepas penahanan slot
                  ruangan tujuan.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="pj-dialog-close"
                  aria-label="Tutup dialog konfirmasi"
                >
                  <X size={16} />
                </button>
              </Dialog.Close>
            </div>

            {cancelTarget && (
              <Alert tone="warning">
                Anda akan membatalkan pengajuan{' '}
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
                  {cancelTarget.target_start_time}–
                  {cancelTarget.target_end_time}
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
                <span>Ya, Batalkan Pengajuan</span>
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
