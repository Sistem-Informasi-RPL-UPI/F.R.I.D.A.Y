import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowRight,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  MapPin,
  MessageSquareText,
  Save,
  Settings2,
  ShieldAlert,
  StickyNote,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError, shouldUseBackendApi } from '../../../shared/api/client';
import { RoomMappingBoard } from '../../../shared/campus-map';
import { useOptionalJadwalStore } from '../../../shared/jadwal';
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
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
import { useCurrentUser } from '../../auth';
import type { RoomLoanItem } from '../../organisasi';
import {
  formatIsoDateId,
  formatIsoDateTimeId,
  getScheduleChangeStatusMeta,
  type ScheduleChangeItem,
} from '../../pj';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoans,
} from '../api/adminRoomLoansApi';
import {
  ADMIN_SCHEDULE_QUERY_KEYS,
  fetchAdminScheduleChanges,
  fetchScheduleChangeSettings,
  reviewAdminScheduleChange,
  updateScheduleChangeSettings,
  type AdminScheduleSortOrder,
} from '../api/adminScheduleChangesApi';
import {
  adminScheduleRejectionSchema,
  deadlineSettingsSchema,
  type AdminScheduleRejectionFormValues,
  type DeadlineSettingsFormValues,
} from '../schemas/adminScheduleSchemas';
import '../styles/adminScheduleApprovals.css';

const ALL_VALUE = '__all__';

const ADMIN_STATUS_OPTIONS = [
  { value: ALL_VALUE, label: 'Semua Status' },
  { value: 'pending', label: 'Menunggu ACC' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'cancelled', label: 'Dibatalkan' },
  { value: 'expired', label: 'Kedaluwarsa' },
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
  { value: 'newest', label: 'Pengajuan Terbaru' },
  { value: 'oldest', label: 'Pengajuan Terlama' },
] as const;

const ADMIN_SORT_LABELS: Record<string, string> = Object.fromEntries(
  ADMIN_SORT_OPTIONS.map((o) => [o.value, o.label]),
);

function AdminRejectDialogContent({
  target,
  isPending,
  onCancel,
  onConfirm,
}: {
  target: ScheduleChangeItem;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminScheduleRejectionFormValues>({
    resolver: zodResolver(adminScheduleRejectionSchema),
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
        Anda akan menolak pengajuan{' '}
        <strong>
          {target.change_type === 'permanent'
            ? 'pindah permanen'
            : 'pindah sementara'}
        </strong>{' '}
        untuk <strong>{target.course?.code ?? '-'}</strong> Kelas{' '}
        <strong>{target.student_class?.name ?? '-'}</strong>.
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
  const canAdminReview = item.status === 'pending';

  return (
    <article
      className="admin-sc-card"
      data-testid={`admin-change-card-${item.id}`}
    >
      <div className="admin-sc-card__top">
        <div className="admin-sc-card__identity">
          <div className="admin-sc-card__title-row">
            <span className="admin-sc-card__code admin-sc-mono">
              {item.course?.code ?? '-'}
            </span>
            <h4 className="admin-sc-card__title">{item.course?.name ?? '-'}</h4>
          </div>
          <div className="admin-sc-card__meta-row">
            <span className="admin-sc-card__meta-chip">
              <UserCheck size={13} aria-hidden="true" />
              <span>
                PJ: <strong>{item.requester?.name ?? '-'}</strong> (NIM:{' '}
                <span className="admin-sc-mono">
                  {item.requester?.nim_nip ?? '-'}
                </span>
                )
              </span>
            </span>
            <span className="admin-sc-card__meta-sep" aria-hidden="true">
              •
            </span>
            <span className="admin-sc-card__meta-chip">
              <Users size={13} aria-hidden="true" />
              <span>Kelas {item.student_class?.name ?? '-'}</span>
            </span>
            <span className="admin-sc-card__meta-sep" aria-hidden="true">
              •
            </span>
            <span className="admin-sc-card__meta-chip">
              <GraduationCap size={13} aria-hidden="true" />
              <span>
                {item.lecturer?.name ?? '-'} (NIP:{' '}
                <span className="admin-sc-mono">
                  {item.lecturer?.nip ?? '-'}
                </span>
                )
              </span>
            </span>
          </div>
        </div>

        <div className="admin-sc-card__right">
          <div className="admin-sc-card__badges">
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <Badge
              tone={item.change_type === 'permanent' ? 'primary' : 'secondary'}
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
      <div className="admin-sc-compare">
        <div className="admin-sc-compare__box">
          <span className="admin-sc-compare__label">Jadwal Asal</span>
          <div className="admin-sc-compare__row">
            <Clock size={14} aria-hidden="true" />
            <span className="admin-sc-compare__title">
              {item.original_slot?.day_name ?? '-'},{' '}
              <span className="admin-sc-mono">
                {item.original_slot?.start_time ?? '-'}–
                {item.original_slot?.end_time ?? '-'}
              </span>
            </span>
          </div>
          <div className="admin-sc-compare__row">
            <MapPin size={14} aria-hidden="true" />
            <span className="admin-sc-compare__meta">
              <strong className="admin-sc-mono">
                {item.original_slot?.room?.short_code ??
                  item.original_slot?.room?.code ??
                  '-'}
              </strong>{' '}
              • {item.original_slot?.room?.name ?? '-'}
            </span>
          </div>
        </div>

        <div className="admin-sc-compare__arrow" aria-hidden="true">
          <ArrowRight size={16} />
        </div>

        <div className="admin-sc-compare__box admin-sc-compare__box--target">
          <span className="admin-sc-compare__label">Jadwal Tujuan</span>
          <div className="admin-sc-compare__row">
            <Calendar size={14} aria-hidden="true" />
            <span className="admin-sc-compare__title">
              {item.change_type === 'temporary' && item.target_date
                ? `${item.target_day_name}, ${formatIsoDateId(item.target_date)}`
                : `Setiap ${item.target_day_name}`}
              ,{' '}
              <span className="admin-sc-mono">
                {item.target_start_time}–{item.target_end_time}
              </span>
            </span>
          </div>
          <div className="admin-sc-compare__row">
            <MapPin size={14} aria-hidden="true" />
            <span className="admin-sc-compare__meta">
              <strong className="admin-sc-mono">
                {item.target_room?.short_code ?? item.target_room?.code ?? '-'}
              </strong>{' '}
              • {item.target_room?.name ?? '-'}
            </span>
          </div>
        </div>
      </div>

      {(item.reason ||
        item.notes ||
        (item.change_type === 'permanent' && item.effective_from) ||
        canAdminReview) && (
        <div className="admin-sc-card__footer">
          {(item.reason ||
            item.notes ||
            (item.change_type === 'permanent' && item.effective_from)) && (
            <div className="admin-sc-card__notes">
              {item.reason && (
                <div className="admin-sc-card__note-item">
                  <MessageSquareText size={14} aria-hidden="true" />
                  <span>
                    <strong>Alasan:</strong> {item.reason}
                  </span>
                </div>
              )}
              {item.notes && (
                <div className="admin-sc-card__note-item">
                  <StickyNote size={14} aria-hidden="true" />
                  <span>
                    <strong>Catatan:</strong> {item.notes}
                  </span>
                </div>
              )}
              {item.change_type === 'permanent' && item.effective_from && (
                <div className="admin-sc-card__note-item">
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

          {canAdminReview && (
            <div className="admin-sc-card__actions">
              <Button
                variant="primary"
                size="sm"
                disabled={isReviewPending}
                onClick={() => onApprove(item)}
              >
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>Setujui</span>
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={isReviewPending}
                onClick={() => onOpenReject(item)}
              >
                <XCircle size={14} aria-hidden="true" />
                <span>Tolak</span>
              </Button>
            </div>
          )}
        </div>
      )}

      {canAdminReview && item.expires_at && (
        <div
          className="admin-sc-card__notice admin-sc-card__notice--info"
          role="status"
        >
          <Clock size={15} aria-hidden="true" />
          <span>
            Batas waktu ACC hingga{' '}
            <strong>{formatIsoDateTimeId(item.expires_at)}</strong>.
          </span>
        </div>
      )}

      {item.status === 'rejected' && item.rejection_reason && (
        <div
          className="admin-sc-card__notice admin-sc-card__notice--danger"
          role="status"
        >
          <ShieldAlert size={15} aria-hidden="true" />
          <span>Alasan penolakan: {item.rejection_reason}</span>
        </div>
      )}
    </article>
  );
}

const ORMAWA_STATUS_OPTIONS = [
  { value: ALL_VALUE, label: 'Semua Status' },
  { value: 'ACTIVE', label: 'Aktif / Berjalan' },
  { value: 'PENDING', label: 'Menunggu Dokumen / Verifikasi' },
  { value: 'COMPLETED', label: 'Selesai / Arsip' },
] as const;

const ORMAWA_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  ORMAWA_STATUS_OPTIONS.map((o) => [o.value, o.label]),
);

function getOrmawaStatusTone(
  status: RoomLoanItem['status'],
): 'primary' | 'success' | 'accent' | 'danger' | 'secondary' {
  if (status === 'completed') return 'success';
  if (
    status === 'awaiting_item_return' ||
    status === 'pending_archive_verification'
  ) {
    return 'primary';
  }
  if (status === 'needs_revision' || status === 'cancelled') {
    return 'danger';
  }
  return 'accent';
}

function AdminOrmawaScheduleCard({ loan }: { loan: RoomLoanItem }) {
  const dateDisplay =
    loan.booking_dates && loan.booking_dates.length > 0
      ? loan.booking_dates.map((d) => formatIsoDateId(d)).join(', ')
      : formatIsoDateId(loan.booking_date);
  const timeDisplay =
    loan.start_time && loan.end_time
      ? `${loan.start_time.slice(0, 5)}–${loan.end_time.slice(0, 5)}`
      : '-';
  const roomDisplay = loan.room
    ? `${loan.room.short_code ?? loan.room.code} • ${loan.room.name}`
    : 'Peminjaman Barang Saja';

  return (
    <article
      className="admin-sc-card"
      data-testid={`sarpras-ormawa-card-${loan.id}`}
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
            <Badge tone={getOrmawaStatusTone(loan.status)}>
              {loan.status_label}
            </Badge>
            <Badge tone="primary">{loan.organization_name}</Badge>
            {loan.has_items && <Badge tone="secondary">Termasuk Barang</Badge>}
          </div>
          <h4 className="admin-sc-card__title">{loan.event_name}</h4>
          <span
            style={{
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            Penanggung jawab: <strong>{loan.pic_name ?? '-'}</strong>
            {loan.pic_phone ? ` (${loan.pic_phone})` : ''}
          </span>
        </div>
      </div>

      <div className="admin-sc-card__grid">
        <div className="admin-sc-meta-item">
          <span className="admin-sc-meta-item__label">Ruangan Kegiatan</span>
          <span className="admin-sc-meta-item__value">{roomDisplay}</span>
          {loan.attendee_count ? (
            <span
              style={{
                fontSize: 'var(--text-body-sm-size)',
                color: 'var(--color-ink-secondary)',
              }}
            >
              Perkiraan {loan.attendee_count} peserta
            </span>
          ) : null}
        </div>

        <div className="admin-sc-meta-item">
          <span className="admin-sc-meta-item__label">Tanggal &amp; Jam</span>
          <span className="admin-sc-meta-item__value">{dateDisplay}</span>
          <span
            className="admin-sc-mono"
            style={{
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            {timeDisplay}
          </span>
        </div>
      </div>
    </article>
  );
}

export function AdminScheduleApprovalsPage() {
  const queryClient = useQueryClient();
  const jadwalStore = useOptionalJadwalStore();
  const userQuery = useCurrentUser(shouldUseBackendApi());
  const isSarpras = userQuery.data?.role === 'sarpras';

  const [changeStatusFilter, setChangeStatusFilter] = useState<string>('');
  const [changeTypeFilter, setChangeTypeFilter] = useState<string>('');
  const [changeSort, setChangeSort] =
    useState<AdminScheduleSortOrder>('newest');
  const [rejectTarget, setRejectTarget] = useState<ScheduleChangeItem | null>(
    null,
  );
  const [ormawaFilter, setOrmawaFilter] = useState<string>(ALL_VALUE);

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
    enabled: !isSarpras,
  });

  const ormawaLoansQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.list({
      status: 'sarpras-monitoring',
    }),
    queryFn: () => fetchAdminRoomLoans(),
    enabled: isSarpras,
  });

  const settingsQuery = useQuery({
    queryKey: ADMIN_SCHEDULE_QUERY_KEYS.settings,
    queryFn: fetchScheduleChangeSettings,
  });

  const changeList = useMemo(
    () => changesQuery.data ?? [],
    [changesQuery.data],
  );

  const ormawaLoans = useMemo(
    () => ormawaLoansQuery.data ?? [],
    [ormawaLoansQuery.data],
  );

  const filteredOrmawaLoans = useMemo(() => {
    if (ormawaFilter === ALL_VALUE) return ormawaLoans;
    if (ormawaFilter === 'COMPLETED') {
      return ormawaLoans.filter((l) => l.status === 'completed');
    }
    if (ormawaFilter === 'PENDING') {
      return ormawaLoans.filter(
        (l) =>
          l.status === 'awaiting_final_document' ||
          l.status === 'pending_archive_verification' ||
          l.status === 'needs_revision',
      );
    }
    return ormawaLoans.filter(
      (l) => l.is_holding_slot && l.status !== 'completed',
    );
  }, [ormawaFilter, ormawaLoans]);

  const ormawaKpi = useMemo(
    () => ({
      total: ormawaLoans.length,
      active: ormawaLoans.filter(
        (l) => l.is_holding_slot && l.status !== 'completed',
      ).length,
      completed: ormawaLoans.filter((l) => l.status === 'completed').length,
    }),
    [ormawaLoans],
  );

  const kpi = useMemo(
    () => ({
      pendingChanges: changeList.filter((i) => i.status === 'pending').length,
      approvedCount: changeList.filter((i) => i.status === 'approved').length,
      deadlineDays: settingsQuery.data?.approval_deadline_business_days ?? 3,
    }),
    [changeList, settingsQuery.data?.approval_deadline_business_days],
  );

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
      void queryClient.invalidateQueries({
        queryKey: ['shared', 'jadwal', 'scheduled-courses'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['mapping-board'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['pj'],
      });
      if (variables.decision === 'approved') {
        void jadwalStore?.refreshFromBackend();
      }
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

  if (isSarpras) {
    return (
      <div className="admin-sc-page">
        <header className="admin-sc-header">
          <div>
            <span className="admin-sc-header__eyebrow">
              MONITORING JADWAL KEGIATAN ORMAWA
            </span>
            <h3 className="admin-sc-header__title">Monitoring Jadwal Ormawa</h3>
            <p className="admin-sc-header__desc">
              Pantau jadwal peminjaman ruangan kegiatan organisasi mahasiswa
              (Ormawa) serta okupansi ruangan kampus terkini.
            </p>
          </div>
        </header>

        <section
          className="admin-sc-kpi-grid"
          aria-label="Ringkasan jadwal Ormawa"
        >
          <div className="admin-sc-kpi-card">
            <span className="admin-sc-kpi-card__label">
              Total Jadwal Ormawa
            </span>
            <span className="admin-sc-kpi-card__value">{ormawaKpi.total}</span>
          </div>
          <div className="admin-sc-kpi-card">
            <span className="admin-sc-kpi-card__label">Aktif / Berjalan</span>
            <span className="admin-sc-kpi-card__value">{ormawaKpi.active}</span>
          </div>
          <div className="admin-sc-kpi-card">
            <span className="admin-sc-kpi-card__label">
              Selesai / Diarsipkan
            </span>
            <span className="admin-sc-kpi-card__value">
              {ormawaKpi.completed}
            </span>
          </div>
        </section>

        <Tabs defaultValue="ormawa-schedules">
          <TabsList
            className="admin-sc-tabs-list"
            aria-label="Kategori monitoring jadwal Ormawa"
          >
            <TabsTrigger
              value="ormawa-schedules"
              className="admin-sc-tab-trigger"
            >
              <CalendarClock size={16} aria-hidden="true" />
              <span>Jadwal Ormawa ({filteredOrmawaLoans.length})</span>
            </TabsTrigger>
            <TabsTrigger value="room-mapping" className="admin-sc-tab-trigger">
              <Building2 size={16} aria-hidden="true" />
              <span>Denah &amp; Okupansi Ruangan</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ormawa-schedules" className="admin-sc-tab-panel">
            <div className="admin-sc-filter-bar">
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <label
                  htmlFor="sarpras-ormawa-status-filter"
                  style={{
                    fontSize: 'var(--text-body-sm-size)',
                    fontWeight: 600,
                    color: 'var(--color-ink-secondary)',
                  }}
                >
                  Filter Status Jadwal Ormawa
                </label>
                <Select
                  items={ORMAWA_STATUS_LABELS}
                  value={ormawaFilter}
                  onValueChange={(nextVal) =>
                    setOrmawaFilter(nextVal || ALL_VALUE)
                  }
                >
                  <SelectTrigger
                    id="sarpras-ormawa-status-filter"
                    aria-label="Filter Status Jadwal Ormawa"
                    className="min-h-10 min-w-[220px]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ORMAWA_STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {ormawaLoansQuery.isLoading ? (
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
                  <span>Memuat jadwal kegiatan Ormawa...</span>
                </div>
              </Card>
            ) : filteredOrmawaLoans.length === 0 ? (
              <Card>
                <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                  Belum ada jadwal kegiatan Ormawa pada filter ini.
                </p>
              </Card>
            ) : (
              <div className="admin-sc-queue-list">
                {filteredOrmawaLoans.map((loan) => (
                  <AdminOrmawaScheduleCard key={loan.id} loan={loan} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="room-mapping" className="admin-sc-tab-panel">
            <RoomMappingBoard />
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  return (
    <div className="admin-sc-page">
      <header className="admin-sc-header">
        <div>
          <span className="admin-sc-header__eyebrow">
            PERSETUJUAN &amp; KEPATUHAN SLA ADMIN
          </span>
          <h3 className="admin-sc-header__title">
            Persetujuan Perubahan Jadwal Kelas
          </h3>
          <p className="admin-sc-header__desc">
            Kelola antrean ACC pengajuan pindah jadwal kuliah (permanen maupun
            sementara), batas hari kerja persetujuan, serta okupansi ruangan
            terkini.
          </p>
        </div>
      </header>

      {/* KPI Strip */}
      <section
        className="admin-sc-kpi-grid"
        aria-label="Ringkasan antrean persetujuan jadwal"
      >
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">Menunggu ACC</span>
          <span className="admin-sc-kpi-card__value">{kpi.pendingChanges}</span>
        </div>
        <div className="admin-sc-kpi-card">
          <span className="admin-sc-kpi-card__label">Disetujui</span>
          <span className="admin-sc-kpi-card__value">{kpi.approvedCount}</span>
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

      <Tabs defaultValue="schedule-changes">
        <TabsList
          className="admin-sc-tabs-list"
          aria-label="Kategori persetujuan jadwal"
        >
          <TabsTrigger
            value="schedule-changes"
            className="admin-sc-tab-trigger"
          >
            <CalendarClock size={16} aria-hidden="true" />
            <span>Pengajuan Perubahan Jadwal ({kpi.pendingChanges})</span>
          </TabsTrigger>
          <TabsTrigger value="room-mapping" className="admin-sc-tab-trigger">
            <Building2 size={16} aria-hidden="true" />
            <span>Denah &amp; Okupansi Ruangan</span>
          </TabsTrigger>
          <TabsTrigger value="settings" className="admin-sc-tab-trigger">
            <Settings2 size={16} aria-hidden="true" />
            <span>Pengaturan Tenggat ACC</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Antrean Persetujuan Perubahan Jadwal */}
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
                  onOpenReject={(entry) => setRejectTarget(entry)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Pemetaan Visual & Okupansi Ruangan */}
        <TabsContent value="room-mapping" className="admin-sc-tab-panel">
          <RoomMappingBoard />
        </TabsContent>

        {/* Tab 3: Pengaturan Tenggat ACC */}
        <TabsContent value="settings" className="admin-sc-tab-panel">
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
              Menentukan batas waktu (Senin–Jumat) bagi admin untuk merespons
              pengajuan perubahan jadwal kuliah. Pengingat otomatis dikirim pada
              setengah tenggat waktu, lalu pengajuan kedaluwarsa jika melewati
              batas.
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
        </TabsContent>
      </Tabs>

      {/* Dialog Penolakan Terpadu Admin */}
      <Dialog
        open={rejectTarget !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !reviewChangeMutation.isPending) {
            setRejectTarget(null);
          }
        }}
      >
        <DialogContent
          className="max-w-lg"
          showCloseButton={!reviewChangeMutation.isPending}
        >
          <DialogHeader>
            <DialogTitle>Tolak Pengajuan Perubahan Jadwal</DialogTitle>
            <DialogDescription>
              Alasan penolakan wajib diisi agar pemohon mendapat kejelasan.
            </DialogDescription>
          </DialogHeader>

          {rejectTarget && (
            <AdminRejectDialogContent
              key={`change-${rejectTarget.id}`}
              target={rejectTarget}
              isPending={reviewChangeMutation.isPending}
              onCancel={() => setRejectTarget(null)}
              onConfirm={(reason) => {
                reviewChangeMutation.mutate({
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
