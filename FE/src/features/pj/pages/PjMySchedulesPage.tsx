import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRightLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Mail,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/shared/components';
import { ApiError, shouldUseBackendApi } from '../../../shared/api/client';
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '../../../shared/ui';
import {
  AUTH_ME_QUERY_KEY,
  useCurrentUser,
  type AuthActivePjAssignment,
} from '../../auth';
import {
  DEMO_PJ_USER,
  fetchClaimedCourseSchedule,
  fetchMySchedules,
  PJ_QUERY_KEYS,
  releasePjAssignment,
  type MyEffectiveScheduleItem,
} from '../api/pjApi';
import { PjClaimForm } from '../components/PjClaimForm';

const DAY_LABELS: Record<string, string> = {
  SENIN: 'Senin',
  SELASA: 'Selasa',
  RABU: 'Rabu',
  KAMIS: 'Kamis',
  JUMAT: 'Jumat',
  SABTU: 'Sabtu',
  MINGGU: 'Minggu',
};

function formatDayName(day: string): string {
  const normalized = day.trim().toUpperCase();
  return DAY_LABELS[normalized] ?? day;
}

export function PjMySchedulesPage() {
  const navigate = useNavigate();
  const useBackend = shouldUseBackendApi();
  const userQuery = useCurrentUser(useBackend);
  const queryClient = useQueryClient();
  const [addCourseOpen, setAddCourseOpen] = useState(false);
  const [assignmentToRelease, setAssignmentToRelease] =
    useState<AuthActivePjAssignment | null>(null);

  const user = useBackend ? (userQuery.data ?? DEMO_PJ_USER) : DEMO_PJ_USER;
  const assignments =
    user.active_pj_assignments && user.active_pj_assignments.length > 0
      ? user.active_pj_assignments
      : user.active_pj_assignment
        ? [user.active_pj_assignment]
        : [];
  const assignment = assignments[assignments.length - 1] ?? null;
  const approvedAssignments = assignments.filter(
    (a) => a.status === 'approved',
  );
  const claimedAssignments = approvedAssignments.filter(
    (a) => a.mata_kuliah_id != null,
  );
  const hasClaimedCourse = claimedAssignments.length > 0;
  const needsToken =
    useBackend &&
    (userQuery.data?.role === 'student' ||
      userQuery.data?.role === 'pj_mata_kuliah') &&
    assignments.length === 0;

  const schedulesQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.mySchedules,
    queryFn: fetchMySchedules,
    retry: false,
    enabled: !hasClaimedCourse && !needsToken,
  });
  const claimedSchedule = useQuery({
    queryKey: [
      'pj',
      'claimed-course-schedule',
      user.id,
      claimedAssignments.map((a) => a.mata_kuliah_id).join(','),
    ],
    queryFn: fetchClaimedCourseSchedule,
    enabled: useBackend && hasClaimedCourse,
  });

  const releaseAssignment = useMutation({
    mutationFn: releasePjAssignment,
    onSuccess: async () => {
      setAssignmentToRelease(null);
      toast.success('Status PJ berhasil dilepas.');
      await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ['pj'] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Status PJ tidak dapat dilepas.',
      );
    },
  });

  function renderReleaseButton(item: AuthActivePjAssignment) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={`Lepas Status PJ untuk ${item.course_name ?? 'mata kuliah'}${item.class_name ? ` kelas ${item.class_name}` : ''}`}
        disabled={releaseAssignment.isPending}
        onClick={() => setAssignmentToRelease(item)}
      >
        Lepas Status PJ
      </Button>
    );
  }

  const releaseDialog = (
    <ConfirmDialog
      open={assignmentToRelease !== null}
      onOpenChange={(open) => {
        if (!open && !releaseAssignment.isPending) {
          setAssignmentToRelease(null);
        }
      }}
      title="Lepas status PJ?"
      description={
        assignmentToRelease
          ? `Anda akan melepas status PJ untuk ${assignmentToRelease.course_name ?? 'mata kuliah ini'}${assignmentToRelease.class_name ? ` (kelas ${assignmentToRelease.class_name})` : ''}.${assignmentToRelease.mata_kuliah_id ? ' Token kelas ini bisa dipakai oleh PJ lain.' : ''}`
          : undefined
      }
      tone="destructive"
      confirmLabel="Lepas Status PJ"
      isLoading={releaseAssignment.isPending}
      onConfirm={() => {
        if (assignmentToRelease) {
          releaseAssignment.mutate(assignmentToRelease.id);
        }
      }}
    />
  );

  function handleNavigateMove(item: MyEffectiveScheduleItem) {
    navigate('/pj/ruangan', {
      state: {
        scheduleEntryId: item.schedule_entry_id,
      },
    });
  }

  const isUnapprovedError =
    schedulesQuery.error instanceof ApiError &&
    schedulesQuery.error.status === 403;

  if (needsToken) {
    return (
      <div className="pj-page">
        <PjClaimForm />
      </div>
    );
  }

  if (hasClaimedCourse) {
    const initials = user.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');

    return (
      <div className="pj-page">
        <section className="pj-identity-strip" aria-label="Informasi PJ">
          <div className="pj-identity-strip__profile">
            <span className="pj-identity-strip__avatar" aria-hidden="true">
              {initials || 'PJ'}
            </span>
            <div className="pj-identity-strip__details">
              <span className="pj-identity-strip__name">{user.name}</span>
              <div className="pj-identity-strip__meta-row">
                <span className="pj-identity-chip">
                  <span className="pj-identity-chip__label">NIM:</span>
                  <span className="pj-identity-chip__value pj-mono">
                    {user.nim_nip ?? '-'}
                  </span>
                </span>
                <span className="pj-identity-chip">
                  <Mail size={13} aria-hidden="true" />
                  <span className="pj-identity-chip__value">{user.email}</span>
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              flexWrap: 'wrap',
            }}
          >
            <Badge tone="success">
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>PJ Aktif ({approvedAssignments.length} MK)</span>
            </Badge>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setAddCourseOpen(true)}
            >
              <Plus size={15} aria-hidden="true" />
              <span>Tambah Mata Kuliah</span>
            </Button>
          </div>
        </section>

        <div className="pj-cards-grid">
          {approvedAssignments.map((item) => {
            const metadataItems = [
              item.prodi ? `Prodi ${item.prodi}` : null,
              item.semester ? `Semester ${item.semester}` : null,
              item.sks ? `${item.sks} SKS` : null,
            ].filter((value): value is string => value !== null);

            return (
              <Card key={item.id} className="pj-active-course-card">
                <div className="pj-active-course-card__top">
                  <div className="pj-active-course-card__badges">
                    <Badge tone="success">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      <span>PJ Aktif</span>
                    </Badge>
                    {item.course_code ? (
                      <Badge tone="primary">
                        <span className="pj-mono">{item.course_code}</span>
                      </Badge>
                    ) : null}
                    {item.class_name ? (
                      <Badge tone="secondary">Kelas {item.class_name}</Badge>
                    ) : null}
                  </div>
                  {item.sks ? (
                    <span className="pj-active-course-card__sks pj-mono">
                      {item.sks} SKS • {item.sks * 50} mnt
                    </span>
                  ) : null}
                </div>

                <div className="pj-active-course-card__main">
                  <span
                    className="pj-active-course-card__icon"
                    aria-hidden="true"
                  >
                    <BookOpen size={22} />
                  </span>
                  <div className="pj-active-course-card__text">
                    <h2 className="pj-active-course-card__title">
                      {item.course_name ?? 'Mata Kuliah'}
                    </h2>

                    {metadataItems.length > 0 ? (
                      <div className="pj-active-course-card__meta-chips">
                        {metadataItems.map((meta) => (
                          <span
                            key={meta}
                            className="pj-active-course-card__meta-pill"
                          >
                            {meta}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>

                {item.mata_kuliah_id != null ? (
                  <div className="pj-active-course-card__note-box">
                    <Info size={15} aria-hidden="true" />
                    <p className="pj-active-course-card__note">
                      Status PJ Anda aktif tanpa perlu persetujuan admin. Hari,
                      jam, dan ruangan tampil otomatis begitu jadwal tersedia di
                      Data Mata Kuliah.
                    </p>
                  </div>
                ) : null}
                <div className="pj-active-course-card__action">
                  {renderReleaseButton(item)}
                </div>
              </Card>
            );
          })}
        </div>

        {releaseDialog}
        <Dialog open={addCourseOpen} onOpenChange={setAddCourseOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Tambah Mata Kuliah PJ</DialogTitle>
            </DialogHeader>
            <PjClaimForm
              mode="add"
              onSuccess={() => setAddCourseOpen(false)}
              onCancel={() => setAddCourseOpen(false)}
            />
          </DialogContent>
        </Dialog>

        <section
          className="pj-claimed-section"
          aria-labelledby="pj-claimed-schedule-heading"
        >
          <div className="pj-toolbar-row">
            <h3 id="pj-claimed-schedule-heading" className="pj-section-title">
              Jadwal Kelas
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void claimedSchedule.refetch()}
              disabled={claimedSchedule.isFetching}
            >
              <RefreshCw
                size={15}
                className={claimedSchedule.isFetching ? 'pj-spin' : undefined}
                aria-hidden="true"
              />
              <span>Perbarui Jadwal</span>
            </Button>
          </div>

          {claimedSchedule.isPending ? (
            <div
              role="status"
              aria-live="polite"
              className="pj-claimed-loading"
            >
              <p className="pj-page-subtitle">Memuat jadwal kelas...</p>
              <div className="pj-cards-grid">
                <Skeleton className="h-36 w-full rounded-[var(--radius-lg)]" />
                <Skeleton className="h-36 w-full rounded-[var(--radius-lg)]" />
              </div>
            </div>
          ) : claimedSchedule.isError ? (
            <Alert tone="danger" role="alert">
              <div className="pj-alert-row">
                <span>Jadwal kelas belum dapat dimuat dari server.</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void claimedSchedule.refetch()}
                >
                  Coba Lagi
                </Button>
              </div>
            </Alert>
          ) : claimedSchedule.data.length === 0 ? (
            <Card className="pj-empty-schedule">
              <div className="pj-empty-schedule__icon" aria-hidden="true">
                <Calendar size={22} />
              </div>
              <h4 className="pj-empty-schedule__title">
                Jadwal kelas belum tersedia
              </h4>
              <p className="pj-empty-schedule__desc">
                Status PJ Anda tetap aktif. Hari, jam, dan ruangan akan tampil
                di sini begitu jadwal tersedia di Data Mata Kuliah.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void claimedSchedule.refetch()}
              >
                Periksa Ulang Jadwal
              </Button>
            </Card>
          ) : (
            <ul
              className="pj-cards-grid pj-claimed-schedule-list"
              aria-label="Jadwal kelas"
            >
              {claimedSchedule.data.map((segment) => (
                <li key={`${segment.mataKuliahId ?? 'mk'}-${segment.id}`}>
                  <article className="pj-schedule-card">
                    <div className="pj-schedule-card__top">
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--space-2)',
                          flexWrap: 'wrap',
                        }}
                      >
                        <h4 className="pj-schedule-card__course">
                          {formatDayName(segment.day)}
                        </h4>
                        {segment.courseCode ? (
                          <Badge tone="primary">
                            <span className="pj-mono">
                              {segment.courseCode}
                            </span>
                          </Badge>
                        ) : null}
                        {segment.className ? (
                          <Badge tone="secondary">
                            Kelas {segment.className}
                          </Badge>
                        ) : null}
                      </div>
                      {segment.badgeLabel ? (
                        <Badge tone="secondary">
                          Sesi {segment.badgeLabel}
                        </Badge>
                      ) : null}
                    </div>

                    {segment.courseName ? (
                      <p
                        style={{
                          margin: '0 0 var(--space-2) 0',
                          fontSize: 'var(--text-body-sm-size)',
                          fontWeight: 600,
                          color: 'var(--color-ink-primary)',
                        }}
                      >
                        {segment.courseName}
                      </p>
                    ) : null}

                    <div className="pj-schedule-card__details">
                      <div className="pj-schedule-card__detail-row">
                        <Calendar size={15} aria-hidden="true" />
                        <div>
                          <span className="pj-claimed-detail-label">
                            Hari:{' '}
                          </span>
                          <span>{formatDayName(segment.day)}</span>
                        </div>
                      </div>
                      <div className="pj-schedule-card__detail-row">
                        <Clock size={15} aria-hidden="true" />
                        <div>
                          <span className="pj-claimed-detail-label">Jam: </span>
                          <span className="pj-mono">{segment.timeDisplay}</span>
                        </div>
                      </div>
                      <div className="pj-schedule-card__detail-row">
                        <MapPin size={15} aria-hidden="true" />
                        <div>
                          <span className="pj-claimed-detail-label">
                            Ruangan:{' '}
                          </span>
                          {segment.roomKode ? (
                            <>
                              <strong className="pj-mono">
                                {segment.roomKode}
                              </strong>
                              <span>
                                {' '}
                                · {segment.roomLabel}
                                {segment.gedung ? ` (${segment.gedung})` : ''}
                              </span>
                            </>
                          ) : (
                            <span>{segment.roomLabel}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pj-schedule-card__actions">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          navigate('/pj/ruangan', {
                            state:
                              segment.scheduleEntryId != null
                                ? { scheduleEntryId: segment.scheduleEntryId }
                                : undefined,
                          })
                        }
                      >
                        <ArrowRightLeft size={15} aria-hidden="true" />
                        <span>Ajukan Pemindahan Kelas</span>
                      </Button>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="pj-page">
      {/* Identitas PJ Ringkas */}
      <section className="pj-identity-strip" aria-label="Informasi PJ">
        <div className="pj-identity-strip__items">
          <div className="pj-identity-chip">
            <span className="pj-identity-chip__label">PJ:</span>
            <span className="pj-identity-chip__value">{user.name}</span>
          </div>
          <div className="pj-identity-chip">
            <span className="pj-identity-chip__label">NIM:</span>
            <span className="pj-identity-chip__value pj-mono">
              {user.nim_nip ?? '-'}
            </span>
          </div>
          <div className="pj-identity-chip">
            <span className="pj-identity-chip__label">Prodi:</span>
            <span className="pj-identity-chip__value">
              {user.study_program?.name ?? '-'}
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            flexWrap: 'wrap',
          }}
        >
          <Badge tone="primary">
            {user.study_program?.code ?? 'PJ'} • Kelas{' '}
            {assignment?.class_name ?? '-'}
          </Badge>
          {useBackend ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAddCourseOpen(true)}
            >
              <Plus size={15} aria-hidden="true" />
              <span>Tambah Mata Kuliah</span>
            </Button>
          ) : null}
        </div>
      </section>

      {useBackend && approvedAssignments.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Mata Kuliah PJ">
          {approvedAssignments.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2">
              <span>
                {item.course_name ?? 'Mata Kuliah'}
                {item.class_name ? ` (kelas ${item.class_name})` : ''}
              </span>
              {renderReleaseButton(item)}
            </li>
          ))}
        </ul>
      ) : null}
      {releaseDialog}
      <Dialog open={addCourseOpen} onOpenChange={setAddCourseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Mata Kuliah PJ</DialogTitle>
          </DialogHeader>
          <PjClaimForm
            mode="add"
            onSuccess={() => setAddCourseOpen(false)}
            onCancel={() => setAddCourseOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {schedulesQuery.isLoading ? (
        <Card>
          <div className="pj-loading-inline">
            <Loader2 size={18} className="pj-spin" aria-hidden="true" />
            <span>Memuat jadwal kelas Anda...</span>
          </div>
        </Card>
      ) : isUnapprovedError ? (
        <Card>
          <Alert tone="warning">
            <ShieldAlert
              size={16}
              style={{
                display: 'inline',
                verticalAlign: '-3px',
                marginRight: '6px',
              }}
              aria-hidden="true"
            />
            Akun Anda belum memiliki penugasan PJ aktif.
          </Alert>
        </Card>
      ) : schedulesQuery.isError ? (
        <Alert tone="danger">
          Gagal memuat jadwal kelas dari server. Silakan muat ulang halaman.
        </Alert>
      ) : (schedulesQuery.data?.length ?? 0) === 0 ? (
        <Card>
          <p style={{ margin: 0, color: 'var(--color-ink-secondary)' }}>
            Belum ada entri jadwal resmi untuk mata kuliah dan kelas Anda pada
            periode aktif.
          </p>
        </Card>
      ) : (
        <div className="pj-cards-grid">
          {schedulesQuery.data?.map((item) => {
            const slot = item.effective_slot;
            const roomCode = slot.room?.short_code ?? slot.room?.code ?? '-';
            const pendingCount = item.active_changes.filter(
              (c) => c.status === 'pending',
            ).length;

            return (
              <article
                key={item.schedule_entry_id}
                className="pj-schedule-card"
                data-testid={`my-schedule-card-${item.schedule_entry_id}`}
              >
                <div className="pj-schedule-card__top">
                  <div
                    style={{
                      display: 'flex',
                      gap: 'var(--space-2)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <Badge tone="primary">
                      <span className="pj-mono">
                        {item.course?.code ?? '-'}
                      </span>
                    </Badge>
                    <Badge tone="secondary">
                      Kelas {item.student_class?.name ?? '-'}
                    </Badge>
                    {item.has_active_permanent_move && (
                      <Badge tone="success">Pindah Permanen Aktif</Badge>
                    )}
                    {pendingCount > 0 && (
                      <Badge tone="accent">{pendingCount} Menunggu ACC</Badge>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="pj-schedule-card__course">
                    {item.course?.name ?? '-'}
                  </h4>
                  <span className="pj-schedule-card__sub-caption">
                    {item.academic_period?.name ?? 'Periode Aktif'} •{' '}
                    {item.course?.sks ?? 0} SKS •{' '}
                    {item.student_class?.student_count ?? 0} Mahasiswa
                  </span>
                </div>

                <div className="pj-schedule-card__details">
                  <div className="pj-schedule-card__detail-row">
                    <UserCheck size={15} aria-hidden="true" />
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'baseline',
                        gap: '0 var(--space-2)',
                      }}
                    >
                      <span>{item.lecturer?.name ?? '-'}</span>
                      <span className="pj-schedule-card__sub-meta pj-mono">
                        NIP {item.lecturer?.nip ?? '-'}
                      </span>
                    </div>
                  </div>
                  <div className="pj-schedule-card__detail-row">
                    <MapPin size={15} aria-hidden="true" />
                    <span>
                      <strong className="pj-mono">{roomCode}</strong> •{' '}
                      {slot.room?.building_name ?? ''} Lt.{' '}
                      {slot.room?.floor ?? '-'}
                    </span>
                  </div>
                  <div className="pj-schedule-card__detail-row">
                    <Calendar size={15} aria-hidden="true" />
                    <span>
                      {slot.day_name} •{' '}
                      <span className="pj-mono">
                        {slot.start_time} - {slot.end_time}
                      </span>
                    </span>
                  </div>
                </div>

                {item.has_active_permanent_move && (
                  <Alert tone="info">
                    Jadwal asal generator:{' '}
                    <span className="pj-mono">
                      {item.original_slot.room?.short_code ??
                        item.original_slot.room?.code}
                    </span>
                    , {item.original_slot.day_name}{' '}
                    <span className="pj-mono">
                      {item.original_slot.start_time}-
                      {item.original_slot.end_time}
                    </span>
                  </Alert>
                )}

                <div className="pj-schedule-card__actions">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleNavigateMove(item)}
                  >
                    <ArrowRightLeft size={15} aria-hidden="true" />
                    <span>Ajukan Pemindahan Kelas</span>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
