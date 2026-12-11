import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightLeft,
  Calendar,
  Loader2,
  MapPin,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { ApiError, shouldUseBackendApi } from '../../../shared/api/client';
import { Alert, Badge, Button, Card } from '../../../shared/ui';
import { useCurrentUser } from '../../auth';
import {
  DEMO_PJ_USER,
  fetchMySchedules,
  PJ_QUERY_KEYS,
  type MyEffectiveScheduleItem,
} from '../api/pjApi';

export function PjMySchedulesPage() {
  const navigate = useNavigate();
  const useBackend = shouldUseBackendApi();
  const userQuery = useCurrentUser(useBackend);
  const user = useBackend ? (userQuery.data ?? DEMO_PJ_USER) : DEMO_PJ_USER;

  const schedulesQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.mySchedules,
    queryFn: fetchMySchedules,
    retry: false,
  });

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

        <Badge tone="primary">
          {user.study_program?.code ?? 'PJ'} • Kelas{' '}
          {user.active_pj_assignment?.class_name ?? '-'}
        </Badge>
      </section>

      {schedulesQuery.isLoading ? (
        <Card>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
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
            Akun PJ Anda belum memiliki penugasan kelas aktif. Silakan hubungi
            admin untuk penetapan penugasan PJ mata kuliah.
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
                  <span
                    style={{
                      fontSize: '0.8125rem',
                      color: 'var(--color-ink-muted)',
                    }}
                  >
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
                        {slot.start_time} – {slot.end_time}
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
                      {item.original_slot.start_time}–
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
