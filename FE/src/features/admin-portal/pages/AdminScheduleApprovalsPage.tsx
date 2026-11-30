import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  GitMerge,
  Loader2,
  Save,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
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
  FormField,
  Input,
  type BadgeTone,
} from '../../../shared/ui';
import {
  formatIsoDateId,
  formatIsoDateTimeId,
  getHostPjStatusMeta,
  getScheduleChangeStatusMeta,
  type PjAssignmentItem,
  type ScheduleChangeItem,
} from '../../pj';
import {
  ADMIN_SCHEDULE_QUERY_KEYS,
  fetchAdminPjAssignments,
  fetchAdminScheduleChanges,
  fetchScheduleChangeSettings,
  reviewAdminPjAssignment,
  reviewAdminScheduleChange,
  updateScheduleChangeSettings,
} from '../api/adminScheduleChangesApi';
import {
  adminPjRejectionSchema,
  adminScheduleRejectionSchema,
  deadlineSettingsSchema,
  type AdminPjRejectionFormValues,
  type DeadlineSettingsFormValues,
} from '../schemas/adminScheduleSchemas';
import '../styles/adminScheduleApprovals.css';

type RejectTarget =
  | { kind: 'pj'; item: PjAssignmentItem }
  | { kind: 'change'; item: ScheduleChangeItem };

function getPjAssignmentStatusMeta(status: PjAssignmentItem['status']): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'pending':
      return { label: 'Menunggu ACC', tone: 'accent' };
    case 'approved':
      return { label: 'Disetujui', tone: 'success' };
    case 'rejected':
      return { label: 'Ditolak', tone: 'danger' };
  }
}

function AdminRejectDialogContent({
  target,
  isPending,
  onCancel,
  onConfirm,
}: {
  target: RejectTarget;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const schema =
    target.kind === 'pj'
      ? adminPjRejectionSchema
      : adminScheduleRejectionSchema;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminPjRejectionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { rejection_reason: '' },
  });

  return (
    <form
      onSubmit={handleSubmit((values) => onConfirm(values.rejection_reason))}
      noValidate
    >
      <p
        style={{
          margin: '0 0 var(--space-3)',
          color: 'var(--color-ink-secondary)',
          fontSize: 'var(--text-body-sm-size)',
        }}
      >
        {target.kind === 'pj' ? (
          <>
            Anda akan menolak klaim PJ dari{' '}
            <strong>{target.item.user?.name ?? '-'}</strong> untuk mata kuliah{' '}
            <strong>
              {target.item.schedule_requirement?.course?.code ?? '-'}
            </strong>{' '}
            (Kelas{' '}
            <strong>
              {target.item.schedule_requirement?.student_class?.name ?? '-'}
            </strong>
            ).
          </>
        ) : (
          <>
            Anda akan menolak pengajuan{' '}
            <strong>
              {target.item.is_merge_request
                ? 'gabung kelas'
                : 'perubahan jadwal'}
            </strong>{' '}
            untuk <strong>{target.item.course?.code ?? '-'}</strong> Kelas{' '}
            <strong>{target.item.student_class?.name ?? '-'}</strong>.
          </>
        )}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label
          htmlFor="admin-rejection-reason"
          style={{
            fontWeight: 600,
            fontSize: 'var(--text-body-sm-size)',
            color: 'var(--color-ink-primary)',
          }}
        >
          Alasan Penolakan <span aria-hidden="true">*</span>
        </label>
        <textarea
          id="admin-rejection-reason"
          className={`admin-sc-textarea ${errors.rejection_reason ? 'admin-sc-textarea--error' : ''}`}
          placeholder="Tuliskan alasan penolakan yang jelas untuk PJ Mata Kuliah..."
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

      <div className="admin-sc-dialog-footer">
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
            <Loader2 size={15} className="admin-sc-spin" aria-hidden="true" />
          )}
          <span>Kirim Penolakan</span>
        </Button>
      </div>
    </form>
  );
}

function AdminScheduleChangeCard({
  item,
  isReviewPending,
  onApprove,
  onOpenReject,
}: {
  item: ScheduleChangeItem;
  isReviewPending: boolean;
  onApprove: (item: ScheduleChangeItem) => void;
  onOpenReject: (item: ScheduleChangeItem) => void;
}) {
  const statusMeta = getScheduleChangeStatusMeta(item.status);
  const hostMeta = getHostPjStatusMeta(item.host_pj_status);
  const waitingHostPj =
    item.is_merge_request && item.host_pj_status === 'pending';
  const canAdminReview = item.status === 'pending';

  const guestCount = item.student_class?.student_count ?? 0;
  const hostCount = item.host_class?.student_count ?? 0;
  const totalStudents = guestCount + hostCount;
  const roomCapacity = item.target_room?.capacity ?? 0;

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
              tone={item.change_type === 'permanent' ? 'primary' : 'secondary'}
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
                {hostMeta.label}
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
              PJ Pengaju: <strong>{item.requester?.name ?? '-'}</strong> (NIM:{' '}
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

        {canAdminReview && (
          <div className="admin-sc-card__actions">
            <Button
              variant="primary"
              size="sm"
              disabled={isReviewPending || waitingHostPj}
              onClick={() => onApprove(item)}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                {item.is_merge_request ? 'Setujui Gabung' : 'Setujui (ACC)'}
              </span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={isReviewPending || waitingHostPj}
              onClick={() => onOpenReject(item)}
            >
              <XCircle size={14} aria-hidden="true" />
              <span>Tolak</span>
            </Button>
          </div>
        )}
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

      {item.is_merge_request && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--space-3)',
            flexWrap: 'wrap',
            padding: 'var(--space-3) var(--space-4)',
            background: 'var(--color-primary-tint)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            fontSize: 'var(--text-body-sm-size)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
            <Users size={15} aria-hidden="true" />
            <span>
              Gabungan: Kelas <strong>{item.student_class?.name ?? '-'}</strong>{' '}
              ({guestCount} mhs) + Kelas Penghuni{' '}
              <strong>{item.host_class?.name ?? '-'}</strong> ({hostCount} mhs)
              {item.host_pj ? ` • PJ Penghuni: ${item.host_pj.name}` : ''}
            </span>
          </div>
          <strong>
            Total {totalStudents} / {roomCapacity || '-'} kursi
          </strong>
        </div>
      )}

      <div
        style={{
          fontSize: 'var(--text-body-sm-size)',
          color: 'var(--color-ink-secondary)',
        }}
      >
        <strong style={{ color: 'var(--color-ink-primary)' }}>Alasan:</strong>{' '}
        {item.reason}
        {item.notes ? ` — Catatan: ${item.notes}` : ''}
      </div>

      {canAdminReview && waitingHostPj && (
        <Alert tone="warning">
          Menunggu persetujuan PJ kelas penghuni terlebih dahulu sebelum Admin
          dapat memproses pengajuan gabung kelas ini.
        </Alert>
      )}

      {canAdminReview && !waitingHostPj && item.expires_at && (
        <Alert tone="info">
          <Clock
            size={15}
            style={{
              display: 'inline',
              verticalAlign: '-3px',
              marginRight: '6px',
            }}
            aria-hidden="true"
          />
          Batas waktu ACC hingga{' '}
          <strong>{formatIsoDateTimeId(item.expires_at)}</strong>.
        </Alert>
      )}

      {item.status === 'rejected' &&
        (item.host_pj_rejection_reason || item.rejection_reason) && (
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
            Alasan penolakan:{' '}
            {item.host_pj_rejection_reason ?? item.rejection_reason}
          </Alert>
        )}
    </article>
  );
}

export function AdminScheduleApprovalsPage() {
  const queryClient = useQueryClient();
  const [pjStatusFilter, setPjStatusFilter] = useState<string>('');
  const [changeStatusFilter, setChangeStatusFilter] = useState<string>('');
  const [changeTypeFilter, setChangeTypeFilter] = useState<string>('');
  const [mergeStatusFilter, setMergeStatusFilter] = useState<string>('');
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null);

  const pjQuery = useQuery({
    queryKey: ADMIN_SCHEDULE_QUERY_KEYS.pjAssignments(pjStatusFilter),
    queryFn: () => fetchAdminPjAssignments(pjStatusFilter || undefined),
  });

  const changesQuery = useQuery({
    queryKey: ADMIN_SCHEDULE_QUERY_KEYS.scheduleChanges(
      false,
      changeStatusFilter,
      changeTypeFilter,
    ),
    queryFn: () =>
      fetchAdminScheduleChanges({
        is_merge_request: false,
        status: changeStatusFilter || undefined,
        change_type: changeTypeFilter || undefined,
      }),
  });

  const mergesQuery = useQuery({
    queryKey: ADMIN_SCHEDULE_QUERY_KEYS.scheduleChanges(
      true,
      mergeStatusFilter,
      '',
    ),
    queryFn: () =>
      fetchAdminScheduleChanges({
        is_merge_request: true,
        status: mergeStatusFilter || undefined,
      }),
  });

  const settingsQuery = useQuery({
    queryKey: ADMIN_SCHEDULE_QUERY_KEYS.settings,
    queryFn: fetchScheduleChangeSettings,
  });

  const pjList = useMemo(() => pjQuery.data ?? [], [pjQuery.data]);
  const changeList = useMemo(
    () => changesQuery.data ?? [],
    [changesQuery.data],
  );
  const mergeList = useMemo(() => mergesQuery.data ?? [], [mergesQuery.data]);

  const kpi = useMemo(
    () => ({
      pendingPj: pjList.filter((i) => i.status === 'pending').length,
      pendingChanges: changeList.filter((i) => i.status === 'pending').length,
      pendingMerges: mergeList.filter((i) => i.status === 'pending').length,
      deadlineDays: settingsQuery.data?.approval_deadline_business_days ?? 3,
    }),
    [
      pjList,
      changeList,
      mergeList,
      settingsQuery.data?.approval_deadline_business_days,
    ],
  );

  const reviewPjMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      rejectionReason,
    }: {
      id: number;
      decision: 'approved' | 'rejected';
      rejectionReason?: string;
    }) => reviewAdminPjAssignment(id, decision, rejectionReason),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.decision === 'approved'
          ? 'Klaim PJ Mata Kuliah berhasil disetujui.'
          : 'Klaim PJ Mata Kuliah telah ditolak.',
      );
      setRejectTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ADMIN_SCHEDULE_QUERY_KEYS.allPrefix,
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : 'Gagal memproses klaim PJ.';
      toast.error(msg);
    },
  });

  const reviewChangeMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      rejectionReason,
    }: {
      id: number;
      decision: 'approved' | 'rejected';
      rejectionReason?: string;
    }) => reviewAdminScheduleChange(id, decision, rejectionReason),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.decision === 'approved'
          ? 'Pengajuan perubahan jadwal berhasil disetujui.'
          : 'Pengajuan perubahan jadwal telah ditolak.',
      );
      setRejectTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ADMIN_SCHEDULE_QUERY_KEYS.allPrefix,
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal memproses persetujuan perubahan jadwal.';
      toast.error(msg);
    },
  });

  const settingsFormValues = useMemo<DeadlineSettingsFormValues>(
    () => ({
      approval_deadline_business_days:
        settingsQuery.data?.approval_deadline_business_days ?? 3,
    }),
    [settingsQuery.data?.approval_deadline_business_days],
  );

  const settingsForm = useForm<DeadlineSettingsFormValues>({
    resolver: zodResolver(deadlineSettingsSchema),
    values: settingsFormValues,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (days: number) => updateScheduleChangeSettings(days),
    onSuccess: (updated) => {
      toast.success(
        `Batas waktu ACC diperbarui menjadi ${updated.approval_deadline_business_days} hari kerja.`,
      );
      void queryClient.invalidateQueries({
        queryKey: ADMIN_SCHEDULE_QUERY_KEYS.settings,
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal menyimpan pengaturan batas hari kerja.';
      toast.error(msg);
    },
  });

  const isAnyRejectionPending =
    reviewPjMutation.isPending || reviewChangeMutation.isPending;

  return (
    <div className="admin-sc-page">
      <header className="admin-sc-header">
        <div>
          <span className="admin-sc-header__eyebrow">
            PERSETUJUAN &amp; KEPATUHAN SLA ADMIN
          </span>
          <h3 className="admin-sc-header__title">
            Persetujuan PJ, Perubahan Jadwal &amp; Gabung Kelas
          </h3>
          <p className="admin-sc-header__desc">
            Kelola antrean verifikasi PJ Mata Kuliah, ACC perubahan jadwal
            kuliah sementara/permanen, penggabungan kelas, serta batas hari
            kerja (Senin–Jumat).
          </p>
        </div>
      </header>

      {/* KPI Strip */}
      <section className="admin-sc-kpi-grid" aria-label="Ringkasan antrean ACC">
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">Klaim PJ Menunggu</span>
          <span className="admin-sc-kpi-card__value">{kpi.pendingPj}</span>
        </div>
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">
            Perubahan Jadwal Menunggu
          </span>
          <span className="admin-sc-kpi-card__value">{kpi.pendingChanges}</span>
        </div>
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">
            Gabung Kelas Menunggu
          </span>
          <span className="admin-sc-kpi-card__value">{kpi.pendingMerges}</span>
        </div>
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">
            Batas Waktu ACC Aktif
          </span>
          <span className="admin-sc-kpi-card__value">
            {kpi.deadlineDays} Hari Kerja
          </span>
        </div>
      </section>

      <Tabs.Root defaultValue="pj-claims">
        <Tabs.List
          className="admin-sc-tabs-list"
          aria-label="Kategori persetujuan dan pengaturan"
        >
          <Tabs.Trigger value="pj-claims" className="admin-sc-tab-trigger">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Klaim PJ Mata Kuliah ({kpi.pendingPj})</span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="schedule-changes"
            className="admin-sc-tab-trigger"
          >
            <CalendarClock size={16} aria-hidden="true" />
            <span>Perubahan Jadwal ({kpi.pendingChanges})</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="merge-requests" className="admin-sc-tab-trigger">
            <GitMerge size={16} aria-hidden="true" />
            <span>Penggabungan Kelas ({kpi.pendingMerges})</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="settings" className="admin-sc-tab-trigger">
            <Settings2 size={16} aria-hidden="true" />
            <span>Pengaturan Batas Hari</span>
          </Tabs.Trigger>
        </Tabs.List>

        {/* Tab 1: Klaim PJ Mata Kuliah */}
        <Tabs.Content value="pj-claims" className="admin-sc-tab-panel">
          <div className="admin-sc-filter-bar">
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
            >
              <label
                htmlFor="admin-pj-status-filter"
                style={{
                  fontSize: 'var(--text-body-sm-size)',
                  fontWeight: 600,
                  color: 'var(--color-ink-secondary)',
                }}
              >
                Filter Status Klaim PJ
              </label>
              <select
                id="admin-pj-status-filter"
                className="admin-sc-select"
                value={pjStatusFilter}
                onChange={(e) => setPjStatusFilter(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="pending">Menunggu ACC</option>
                <option value="approved">Disetujui</option>
                <option value="rejected">Ditolak</option>
              </select>
            </div>
          </div>

          {pjQuery.isLoading ? (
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
                <span>Memuat antrean klaim PJ...</span>
              </div>
            </Card>
          ) : pjList.length === 0 ? (
            <Card>
              <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                Tidak ada klaim PJ Mata Kuliah pada filter ini.
              </p>
            </Card>
          ) : (
            <div className="admin-sc-queue-list">
              {pjList.map((item) => {
                const statusMeta = getPjAssignmentStatusMeta(item.status);
                return (
                  <article
                    key={item.id}
                    className="admin-sc-card"
                    data-testid={`admin-pj-card-${item.id}`}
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
                          <Badge tone={statusMeta.tone}>
                            {statusMeta.label}
                          </Badge>
                          <Badge tone="primary">
                            <span className="admin-sc-mono">
                              {item.schedule_requirement?.course?.code ?? '-'}
                            </span>
                          </Badge>
                        </div>
                        <h4 style={{ margin: 0 }}>
                          {item.user?.name ?? '-'} (NIM:{' '}
                          <span className="admin-sc-mono">
                            {item.user?.nim_nip ?? '-'}
                          </span>
                          )
                        </h4>
                        <span
                          style={{
                            fontSize: 'var(--text-body-sm-size)',
                            color: 'var(--color-ink-secondary)',
                          }}
                        >
                          {item.user?.email ?? '-'} • Prodi{' '}
                          {item.user?.study_program?.name ?? '-'}
                        </span>
                      </div>

                      {item.status === 'pending' && (
                        <div className="admin-sc-card__actions">
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={reviewPjMutation.isPending}
                            onClick={() =>
                              reviewPjMutation.mutate({
                                id: item.id,
                                decision: 'approved',
                              })
                            }
                          >
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>Setujui PJ</span>
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={reviewPjMutation.isPending}
                            onClick={() =>
                              setRejectTarget({ kind: 'pj', item })
                            }
                          >
                            <XCircle size={14} aria-hidden="true" />
                            <span>Tolak</span>
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="admin-sc-meta-grid">
                      <div className="admin-sc-meta-item">
                        <span className="admin-sc-meta-item__label">
                          Mata Kuliah
                        </span>
                        <span className="admin-sc-meta-item__value">
                          {item.schedule_requirement?.course?.name ?? '-'}
                        </span>
                      </div>
                      <div className="admin-sc-meta-item">
                        <span className="admin-sc-meta-item__label">
                          Kelas &amp; Jumlah Mahasiswa
                        </span>
                        <span className="admin-sc-meta-item__value">
                          Kelas{' '}
                          {item.schedule_requirement?.student_class?.name ??
                            '-'}{' '}
                          (
                          {item.schedule_requirement?.student_class
                            ?.student_count ?? 0}{' '}
                          mhs)
                        </span>
                      </div>
                      <div className="admin-sc-meta-item">
                        <span className="admin-sc-meta-item__label">
                          Dosen Pengampu
                        </span>
                        <span className="admin-sc-meta-item__value">
                          {item.schedule_requirement?.lecturer?.name ?? '-'} (
                          <span className="admin-sc-mono">
                            {item.schedule_requirement?.lecturer?.nip ?? '-'}
                          </span>
                          )
                        </span>
                      </div>
                    </div>

                    {item.notes && (
                      <div
                        style={{
                          fontSize: 'var(--text-body-sm-size)',
                          color: 'var(--color-ink-secondary)',
                        }}
                      >
                        <strong style={{ color: 'var(--color-ink-primary)' }}>
                          Catatan Pengaju:
                        </strong>{' '}
                        {item.notes}
                      </div>
                    )}

                    {item.status === 'rejected' && item.rejection_reason && (
                      <Alert tone="danger">
                        Alasan penolakan: {item.rejection_reason}
                      </Alert>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </Tabs.Content>

        {/* Tab 2: Perubahan Jadwal */}
        <Tabs.Content value="schedule-changes" className="admin-sc-tab-panel">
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
              <select
                id="admin-change-status-filter"
                className="admin-sc-select"
                value={changeStatusFilter}
                onChange={(e) => setChangeStatusFilter(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="pending">Menunggu ACC</option>
                <option value="approved">Disetujui</option>
                <option value="rejected">Ditolak</option>
                <option value="cancelled">Dibatalkan</option>
                <option value="expired">Kedaluwarsa</option>
              </select>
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
              <select
                id="admin-change-type-filter"
                className="admin-sc-select"
                value={changeTypeFilter}
                onChange={(e) => setChangeTypeFilter(e.target.value)}
              >
                <option value="">Semua Tipe</option>
                <option value="temporary">Pindah Sementara</option>
                <option value="permanent">Pindah Permanen</option>
              </select>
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
                <span>Memuat antrean perubahan jadwal...</span>
              </div>
            </Card>
          ) : changeList.length === 0 ? (
            <Card>
              <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                Tidak ada pengajuan perubahan jadwal pada filter ini.
              </p>
            </Card>
          ) : (
            <div className="admin-sc-queue-list">
              {changeList.map((item) => (
                <AdminScheduleChangeCard
                  key={item.id}
                  item={item}
                  isReviewPending={reviewChangeMutation.isPending}
                  onApprove={(entry) =>
                    reviewChangeMutation.mutate({
                      id: entry.id,
                      decision: 'approved',
                    })
                  }
                  onOpenReject={(entry) =>
                    setRejectTarget({ kind: 'change', item: entry })
                  }
                />
              ))}
            </div>
          )}
        </Tabs.Content>

        {/* Tab 3: Penggabungan Kelas */}
        <Tabs.Content value="merge-requests" className="admin-sc-tab-panel">
          <div className="admin-sc-filter-bar">
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
            >
              <label
                htmlFor="admin-merge-status-filter"
                style={{
                  fontSize: 'var(--text-body-sm-size)',
                  fontWeight: 600,
                  color: 'var(--color-ink-secondary)',
                }}
              >
                Filter Status Gabung Kelas
              </label>
              <select
                id="admin-merge-status-filter"
                className="admin-sc-select"
                value={mergeStatusFilter}
                onChange={(e) => setMergeStatusFilter(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="pending">Menunggu ACC</option>
                <option value="approved">Disetujui</option>
                <option value="rejected">Ditolak</option>
                <option value="expired">Kedaluwarsa</option>
              </select>
            </div>
          </div>

          {mergesQuery.isLoading ? (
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
                <span>Memuat antrean penggabungan kelas...</span>
              </div>
            </Card>
          ) : mergeList.length === 0 ? (
            <Card>
              <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                Tidak ada pengajuan penggabungan kelas pada filter ini.
              </p>
            </Card>
          ) : (
            <div className="admin-sc-queue-list">
              {mergeList.map((item) => (
                <AdminScheduleChangeCard
                  key={item.id}
                  item={item}
                  isReviewPending={reviewChangeMutation.isPending}
                  onApprove={(entry) =>
                    reviewChangeMutation.mutate({
                      id: entry.id,
                      decision: 'approved',
                    })
                  }
                  onOpenReject={(entry) =>
                    setRejectTarget({ kind: 'change', item: entry })
                  }
                />
              ))}
            </div>
          )}
        </Tabs.Content>

        {/* Tab 4: Pengaturan Batas Hari */}
        <Tabs.Content value="settings" className="admin-sc-tab-panel">
          <Card>
            <h4 style={{ margin: '0 0 var(--space-2)' }}>
              Pengaturan Batas Waktu Persetujuan (Hari Kerja)
            </h4>
            <p
              style={{
                margin: '0 0 var(--space-4)',
                color: 'var(--color-ink-secondary)',
                fontSize: '0.9375rem',
              }}
            >
              Menentukan batas waktu (Senin–Jumat) bagi admin dan PJ kelas
              penghuni untuk merespons pengajuan perubahan jadwal maupun gabung
              kelas. Pengingat otomatis dikirim pada setengah tenggat waktu,
              lalu pengajuan kedaluwarsa jika melewati batas.
            </p>

            <form
              className="admin-sc-settings-form"
              onSubmit={settingsForm.handleSubmit((values) => {
                updateSettingsMutation.mutate(
                  values.approval_deadline_business_days,
                );
              })}
              noValidate
            >
              <FormField
                id="approval_deadline_business_days"
                label="Batas Hari Kerja Persetujuan (1–30 Hari Kerja)"
                error={
                  settingsForm.formState.errors.approval_deadline_business_days
                    ?.message
                }
              >
                <Input
                  id="approval_deadline_business_days"
                  type="number"
                  min={1}
                  max={30}
                  required
                  hasError={Boolean(
                    settingsForm.formState.errors
                      .approval_deadline_business_days,
                  )}
                  {...settingsForm.register('approval_deadline_business_days', {
                    valueAsNumber: true,
                  })}
                />
              </FormField>

              <p
                style={{
                  margin: 0,
                  fontSize: 'var(--text-body-sm-size)',
                  color: 'var(--color-ink-muted)',
                }}
              >
                Hari kerja dihitung Senin s.d. Jumat. Nilai awal sistem adalah 3
                hari kerja.
              </p>

              {settingsQuery.data && (
                <div
                  style={{
                    fontSize: 'var(--text-body-sm-size)',
                    color: 'var(--color-ink-muted)',
                  }}
                >
                  Pembaruan terakhir:{' '}
                  {formatIsoDateTimeId(settingsQuery.data.updated_at)}
                  {settingsQuery.data.updated_by
                    ? ` oleh ${settingsQuery.data.updated_by.name}`
                    : ''}
                </div>
              )}

              <div>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={updateSettingsMutation.isPending}
                >
                  {updateSettingsMutation.isPending ? (
                    <Loader2
                      size={16}
                      className="admin-sc-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Save size={16} aria-hidden="true" />
                  )}
                  <span>Simpan Pengaturan Batas Hari</span>
                </Button>
              </div>
            </form>
          </Card>
        </Tabs.Content>
      </Tabs.Root>

      {/* Dialog Penolakan Terpadu Admin */}
      <Dialog.Root
        open={rejectTarget !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !isAnyRejectionPending) {
            setRejectTarget(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="admin-sc-dialog-overlay" />
          <Dialog.Content className="admin-sc-dialog-content">
            <div className="admin-sc-dialog-header">
              <div>
                <Dialog.Title
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-heading)',
                    fontSize: 'var(--text-h6-size)',
                  }}
                >
                  {rejectTarget?.kind === 'pj'
                    ? 'Tolak Klaim PJ Mata Kuliah'
                    : 'Tolak Pengajuan Perubahan Jadwal'}
                </Dialog.Title>
                <Dialog.Description
                  style={{
                    margin: 'var(--space-1) 0 0',
                    color: 'var(--color-ink-secondary)',
                    fontSize: 'var(--text-body-sm-size)',
                  }}
                >
                  Alasan penolakan wajib diisi agar pemohon mendapat kejelasan.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="admin-sc-dialog-close"
                  aria-label="Tutup dialog penolakan"
                >
                  <X size={16} />
                </button>
              </Dialog.Close>
            </div>

            {rejectTarget && (
              <AdminRejectDialogContent
                key={`${rejectTarget.kind}-${rejectTarget.item.id}`}
                target={rejectTarget}
                isPending={isAnyRejectionPending}
                onCancel={() => setRejectTarget(null)}
                onConfirm={(reason) => {
                  if (rejectTarget.kind === 'pj') {
                    reviewPjMutation.mutate({
                      id: rejectTarget.item.id,
                      decision: 'rejected',
                      rejectionReason: reason,
                    });
                  } else {
                    reviewChangeMutation.mutate({
                      id: rejectTarget.item.id,
                      decision: 'rejected',
                      rejectionReason: reason,
                    });
                  }
                }}
              />
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
