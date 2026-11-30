import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  GitMerge,
  Loader2,
  ShieldAlert,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import { Alert, Badge, Button, Card } from '../../../shared/ui';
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
      <header className="pj-page-header">
        <div>
          <span className="pj-page-header__eyebrow">PENGGABUNGAN KELAS</span>
          <h3 className="pj-page-header__title">
            Inbox Persetujuan Gabung Kelas
          </h3>
          <p className="pj-page-header__desc">
            Tinjau permintaan penggabungan kelas dari PJ kelas lain dengan mata
            kuliah dan dosen yang sama sebelum diteruskan ke Admin Akademik.
          </p>
        </div>
      </header>

      <Alert tone="info">
        Persetujuan dari Anda sebagai PJ kelas penghuni tidak langsung mengubah
        jadwal; pengajuan tetap menunggu ACC akhir Admin Akademik dan batas
        waktu admin akan di-reset otomatis saat Anda menyetujui.
      </Alert>

      {/* Filter Bar */}
      <section className="pj-filter-bar" aria-label="Filter inbox gabung kelas">
        <div className="pj-filter-group">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label
              htmlFor="pj-merge-status-filter"
              style={{
                fontSize: 'var(--text-body-sm-size)',
                fontWeight: 600,
                color: 'var(--color-ink-secondary)',
              }}
            >
              Filter Status Respons Anda
            </label>
            <select
              id="pj-merge-status-filter"
              className="pj-select"
              value={hostStatusFilter}
              onChange={(e) => setHostStatusFilter(e.target.value)}
            >
              <option value="">Semua Status</option>
              <option value="pending">Menunggu Respons PJ Penghuni</option>
              <option value="approved">Sudah Disetujui</option>
              <option value="rejected">Sudah Ditolak</option>
            </select>
          </div>
        </div>
      </section>

      {/* Daftar Permintaan */}
      {mergeQuery.isLoading ? (
        <Card>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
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
          <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
            Tidak ada permintaan gabung kelas yang menunggu pada filter ini.
          </p>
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
      <Dialog.Root
        open={rejectTarget !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !respondMutation.isPending) {
            setRejectTarget(null);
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
                  Tolak Permintaan Gabung Kelas
                </Dialog.Title>
                <Dialog.Description
                  style={{
                    margin: 'var(--space-1) 0 0',
                    color: 'var(--color-ink-secondary)',
                    fontSize: 'var(--text-body-sm-size)',
                  }}
                >
                  Alasan penolakan wajib diisi.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="pj-dialog-close"
                  aria-label="Tutup dialog penolakan"
                >
                  <X size={16} />
                </button>
              </Dialog.Close>
            </div>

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
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
