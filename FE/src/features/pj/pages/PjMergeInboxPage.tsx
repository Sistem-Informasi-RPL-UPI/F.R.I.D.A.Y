import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  GitMerge,
  Inbox,
  Loader2,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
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
  fetchMergeRequests,
  PJ_QUERY_KEYS,
  respondToMergeRequest,
  type ScheduleChangeItem,
} from '../api/pjApi';
import { PjNotificationPanel } from '../components/PjNotificationPanel';
import {
  rejectionReasonSchema,
  type RejectionReasonFormValues,
} from '../schemas/scheduleChangeSchema';
import {
  formatIsoDateId,
  formatIsoDateTimeId,
  getHostPjStatusMeta,
  getScheduleChangeStatusMeta,
} from '../utils/scheduleSlotHelpers';

const MERGE_NOTIF_TYPES = ['merge'] as const;

const ALL_HOST_STATUS = '__all__';

const HOST_STATUS_OPTIONS = [
  { value: ALL_HOST_STATUS, label: 'Semua Status' },
  { value: 'pending', label: 'Menunggu Respons PJ Penghuni' },
  { value: 'approved', label: 'Sudah Disetujui' },
  { value: 'rejected', label: 'Sudah Ditolak' },
] as const;

const HOST_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  HOST_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

function RejectMergeDialogContent({
  target,
  isPending,
  onCancel,
  onSubmitReason,
}: {
  target: ScheduleChangeItem;
  isPending: boolean;
  onCancel: () => void;
  onSubmitReason: (reason: string) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RejectionReasonFormValues>({
    resolver: zodResolver(rejectionReasonSchema),
    defaultValues: { rejection_reason: '' },
  });

  return (
    <form
      onSubmit={handleSubmit((values) => {
        onSubmitReason(values.rejection_reason);
      })}
      noValidate
    >
      <p
        style={{
          margin: '0 0 var(--space-3)',
          color: 'var(--color-ink-secondary)',
          fontSize: 'var(--text-body-sm-size)',
        }}
      >
        Kelas tamu <strong>{target.student_class?.name ?? '-'}</strong> (
        {target.requester?.name ?? '-'}) mengajukan gabung pada mata kuliah{' '}
        <strong>{target.course?.code}</strong>. Jelaskan alasan penolakan agar
        dapat dilihat oleh PJ pengaju.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label
          htmlFor="merge-rejection-reason"
          style={{
            fontWeight: 600,
            fontSize: 'var(--text-body-sm-size)',
            color: 'var(--color-ink-primary)',
          }}
        >
          Alasan Penolakan <span aria-hidden="true">*</span>
        </label>
        <textarea
          id="merge-rejection-reason"
          className={`pj-textarea ${errors.rejection_reason ? 'pj-textarea--error' : ''}`}
          placeholder="Contoh: Kelas kami sedang melaksanakan ujian mandiri pada jam tersebut."
          {...register('rejection_reason')}
        />
        {errors.rejection_reason && (
          <span
            role="alert"
            style={{
              color: 'var(--color-danger)',
              fontSize: 'var(--text-body-sm-size)',
              fontWeight: 600,
            }}
          >
            {errors.rejection_reason.message}
          </span>
        )}
      </div>

      <div className="pj-dialog-footer">
        <Button
          variant="outline"
          size="md"
          disabled={isPending}
          onClick={onCancel}
        >
          Batal
        </Button>
        <Button type="submit" variant="danger" size="md" disabled={isPending}>
          {isPending && (
            <Loader2 size={15} className="pj-spin" aria-hidden="true" />
          )}
          <span>Kirim Penolakan</span>
        </Button>
      </div>
    </form>
  );
}

export function PjMergeInboxPage() {
  const queryClient = useQueryClient();
  const [hostStatusFilter, setHostStatusFilter] = useState<string>('');
  const [rejectTarget, setRejectTarget] = useState<ScheduleChangeItem | null>(
    null,
  );

  const mergeQuery = useQuery({
    queryKey: [...PJ_QUERY_KEYS.mergeRequests, hostStatusFilter],
    queryFn: () =>
      fetchMergeRequests({
        host_pj_status: hostStatusFilter || undefined,
      }),
  });

  const requests = useMemo(() => mergeQuery.data ?? [], [mergeQuery.data]);

  const respondMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      rejectionReason,
    }: {
      id: number;
      decision: 'approved' | 'rejected';
      rejectionReason?: string;
    }) => respondToMergeRequest(id, decision, rejectionReason),
    onSuccess: (_data, variables) => {
      if (variables.decision === 'approved') {
        toast.success(
          'Permintaan gabung kelas disetujui dan diteruskan ke Admin Akademik.',
        );
      } else {
        toast.success('Permintaan gabung kelas ditolak.');
      }
      setRejectTarget(null);
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.mergeRequests,
      });
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.notifications,
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim respons permintaan gabung kelas.';
      toast.error(msg);
    },
  });

  return (
    <div className="pj-page">
      <Alert tone="info">
        Persetujuan Anda akan diteruskan untuk ACC akhir Admin Akademik.
      </Alert>

      {/* Filter Bar */}
      <section className="pj-filter-bar" aria-label="Filter inbox gabung kelas">
        <div className="pj-filter-group">
          <div className="pj-filter-field">
            <label
              htmlFor="pj-merge-status-filter"
              className="pj-filter-field__label"
            >
              Filter Status Respons Anda
            </label>
            <Select
              items={HOST_STATUS_LABELS}
              value={hostStatusFilter || ALL_HOST_STATUS}
              onValueChange={(nextValue) =>
                setHostStatusFilter(
                  !nextValue || nextValue === ALL_HOST_STATUS ? '' : nextValue,
                )
              }
            >
              <SelectTrigger
                id="pj-merge-status-filter"
                aria-label="Filter Status Respons Anda"
                className="pj-select-trigger pj-select-trigger--wide"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HOST_STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {hostStatusFilter && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHostStatusFilter('')}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset Filter</span>
          </Button>
        )}
      </section>

      {/* Daftar Permintaan */}
      {mergeQuery.isLoading ? (
        <Card>
          <div className="pj-loading-inline">
            <Loader2 size={18} className="pj-spin" aria-hidden="true" />
            <span>Memuat inbox permintaan gabung kelas...</span>
          </div>
        </Card>
      ) : mergeQuery.isError ? (
        <Alert tone="danger">
          Gagal memuat permintaan gabung kelas. Silakan muat ulang halaman.
        </Alert>
      ) : requests.length === 0 ? (
        <Card>
          <div className="pj-empty-state">
            <span className="pj-empty-state__icon" aria-hidden="true">
              <Inbox size={20} />
            </span>
            <p className="pj-empty-state__text">
              Tidak ada permintaan gabung kelas yang menunggu pada filter ini.
            </p>
          </div>
        </Card>
      ) : (
        <div className="pj-history-list">
          {requests.map((item) => {
            const hostMeta = getHostPjStatusMeta(item.host_pj_status);
            const overallMeta = getScheduleChangeStatusMeta(item.status);
            const guestCount = item.student_class?.student_count ?? 0;
            const hostCount = item.host_class?.student_count ?? 0;
            const totalStudents = guestCount + hostCount;
            const roomCapacity = item.target_room?.capacity ?? 0;
            const capacityPct =
              roomCapacity > 0
                ? Math.min(
                    100,
                    Math.round((totalStudents / roomCapacity) * 100),
                  )
                : 0;
            const canRespond =
              item.host_pj_status === 'pending' && item.status === 'pending';

            return (
              <article
                key={item.id}
                className="pj-history-card"
                data-testid={`pj-merge-card-${item.id}`}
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
                      <Badge tone="primary">
                        <GitMerge
                          size={12}
                          style={{
                            display: 'inline',
                            verticalAlign: '-2px',
                            marginRight: '4px',
                          }}
                          aria-hidden="true"
                        />
                        Gabung Kelas
                      </Badge>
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
                      <Badge tone={hostMeta.tone}>{hostMeta.label}</Badge>
                      <Badge tone={overallMeta.tone}>
                        Status Akhir: {overallMeta.label}
                      </Badge>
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
                        Pengaju: <strong>{item.requester?.name ?? '-'}</strong>{' '}
                        (NIM:{' '}
                        <span className="pj-mono">
                          {item.requester?.nim_nip ?? '-'}
                        </span>
                        ) • Kelas Tamu{' '}
                        <strong>{item.student_class?.name ?? '-'}</strong> →
                        Kelas Anda{' '}
                        <strong>{item.host_class?.name ?? '-'}</strong>
                      </span>
                    </div>
                  </div>

                  {canRespond && (
                    <div
                      style={{
                        display: 'flex',
                        gap: 'var(--space-2)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={respondMutation.isPending}
                        onClick={() =>
                          respondMutation.mutate({
                            id: item.id,
                            decision: 'approved',
                          })
                        }
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>Setujui Gabung</span>
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={respondMutation.isPending}
                        onClick={() => setRejectTarget(item)}
                      >
                        <XCircle size={14} aria-hidden="true" />
                        <span>Tolak Gabung</span>
                      </Button>
                    </div>
                  )}
                </div>

                {/* Slot & Kapasitas */}
                <div className="pj-locked-box" style={{ marginBottom: 0 }}>
                  <div className="pj-meta-item">
                    <span className="pj-meta-item__label">
                      Ruangan Gabungan
                    </span>
                    <span className="pj-meta-item__value">
                      {item.target_room?.short_code ??
                        item.target_room?.code ??
                        '-'}{' '}
                      • {item.target_room?.name ?? '-'}
                    </span>
                  </div>
                  <div className="pj-meta-item">
                    <span className="pj-meta-item__label">Waktu Pertemuan</span>
                    <span className="pj-meta-item__value">
                      {item.change_type === 'temporary' && item.target_date
                        ? `${item.target_day_name}, ${formatIsoDateId(item.target_date)}`
                        : `Setiap ${item.target_day_name}`}{' '}
                      •{' '}
                      <span className="pj-mono">
                        {item.target_start_time}–{item.target_end_time}
                      </span>
                    </span>
                  </div>
                  <div className="pj-meta-item">
                    <span className="pj-meta-item__label">Dosen Pengampu</span>
                    <span className="pj-meta-item__value">
                      {item.lecturer?.name ?? '-'} (NIP:{' '}
                      <span className="pj-mono">
                        {item.lecturer?.nip ?? '-'}
                      </span>
                      )
                    </span>
                  </div>
                </div>

                {/* Capacity Comparison */}
                <div className="pj-capacity-meter">
                  <div className="pj-capacity-meter__head">
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: 600,
                        color: 'var(--color-ink-primary)',
                      }}
                    >
                      <Users size={15} aria-hidden="true" />
                      Perbandingan Kapasitas Ruangan
                    </span>
                    <span>
                      Kelas {item.student_class?.name ?? '-'} ({guestCount}) +
                      Kelas {item.host_class?.name ?? '-'} ({hostCount}) ={' '}
                      <strong>
                        {totalStudents} / {roomCapacity || '-'} kursi
                      </strong>
                      {roomCapacity > 0 && (
                        <span className="pj-capacity-meter__pct">
                          {' '}
                          ({capacityPct}%)
                        </span>
                      )}
                    </span>
                  </div>
                  {roomCapacity > 0 && (
                    <div className="pj-capacity-meter__bar">
                      <div
                        className={`pj-capacity-meter__fill ${totalStudents > roomCapacity * 0.9 ? 'pj-capacity-meter__fill--warn' : ''}`}
                        style={{ width: `${capacityPct}%` }}
                      />
                    </div>
                  )}
                </div>

                <div
                  style={{
                    fontSize: 'var(--text-body-sm-size)',
                    color: 'var(--color-ink-secondary)',
                  }}
                >
                  <strong style={{ color: 'var(--color-ink-primary)' }}>
                    Alasan Pengajuan:
                  </strong>{' '}
                  {item.reason}
                  {item.notes ? ` — Catatan: ${item.notes}` : ''}
                </div>

                {canRespond && item.expires_at && (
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
                    Batas waktu respons hingga{' '}
                    <strong>{formatIsoDateTimeId(item.expires_at)}</strong>.
                  </Alert>
                )}

                {item.host_pj_status === 'approved' &&
                  item.host_pj_responded_at && (
                    <Alert tone="success">
                      Anda telah menyetujui permintaan ini pada{' '}
                      {formatIsoDateTimeId(item.host_pj_responded_at)}.
                    </Alert>
                  )}

                {item.host_pj_status === 'rejected' &&
                  item.host_pj_rejection_reason && (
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
                      Ditolak oleh Anda: {item.host_pj_rejection_reason}
                    </Alert>
                  )}
              </article>
            );
          })}
        </div>
      )}

      <PjNotificationPanel
        title="Notifikasi Gabung Kelas"
        filterTypes={MERGE_NOTIF_TYPES}
      />

      {/* Dialog Penolakan Gabung Kelas */}
      <Dialog
        open={rejectTarget !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !respondMutation.isPending) {
            setRejectTarget(null);
          }
        }}
      >
        <DialogContent
          className="max-w-lg"
          showCloseButton={!respondMutation.isPending}
        >
          <DialogHeader>
            <DialogTitle>Tolak Permintaan Gabung Kelas</DialogTitle>
            <DialogDescription>Alasan penolakan wajib diisi.</DialogDescription>
          </DialogHeader>

          {rejectTarget && (
            <RejectMergeDialogContent
              key={rejectTarget.id}
              target={rejectTarget}
              isPending={respondMutation.isPending}
              onCancel={() => setRejectTarget(null)}
              onSubmitReason={(reason) => {
                respondMutation.mutate({
                  id: rejectTarget.id,
                  decision: 'rejected',
                  rejectionReason: reason,
                });
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
