import { AlertCircle } from 'lucide-react';
import {
  formatSemesterKelas,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';
import type { MatrixOverlayItem } from '../hooks/useMatrixOverlay';

interface MatrixOverlayCardProps {
  items: MatrixOverlayItem[];
  setDetailOverlay: (item: TemporaryScheduleOverlay | null) => void;
}
export function MatrixOverlayCard({
  items,
  setDetailOverlay,
}: MatrixOverlayCardProps) {
  return items.map((entry) => {
    if (entry.kind === 'loan') {
      const loan = entry.data;
      const isLoanApproved =
        loan.status === 'completed' || loan.status === 'awaiting_item_return';
      const isPending = !isLoanApproved;
      const shortBadge = isPending ? 'Menunggu ACC' : 'Acara Ormawa';
      const overlayDetail: TemporaryScheduleOverlay = {
        id: loan.loanId,
        day: loan.day,
        room: loan.room,
        pos: loan.pos,
        len: loan.len,
        includeBreak: loan.includeBreak,
        targetDate: loan.bookingDate,
        courseCode: 'ORMAWA',
        courseName: loan.eventName,
        prodi: 'ORMAWA',
        semester: '',
        kelas: '',
        lecturerName: loan.picName,
        requesterName: loan.organizationName,
        timeDisplay: loan.timeDisplay,
        roomKode: loan.roomKode,
        reason: null,
        bookingKind: isPending ? 'org_pending' : 'org_approved',
        bookedBy: loan.organizationName,
        statusLabel: isPending ? 'Menunggu ACC Ormawa' : 'Acara Ormawa',
        eventName: loan.eventName,
      };

      return (
        <div
          key={`loan-${loan.id}`}
          role="button"
          tabIndex={0}
          data-testid={`room-loan-card-${loan.loanId}`}
          onClick={(e) => {
            e.stopPropagation();
            setDetailOverlay(overlayDetail);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              setDetailOverlay(overlayDetail);
            }
          }}
          className={`ds-course-card ds-temp-move-card ${isPending ? 'ds-temp-move-card--pending' : 'ds-temp-move-card--org'}`}
          title={`${shortBadge} (${loan.bookingDate} • ${loan.timeDisplay}) • ${loan.eventName} • ${loan.organizationName} (Klik untuk detail)`}
        >
          <div
            className={`ds-temp-move-card__badge ${isPending ? 'ds-temp-move-card__badge--pending' : 'ds-temp-move-card__badge--org'}`}
          >
            {isPending ? (
              <AlertCircle
                size={11}
                strokeWidth={2.5}
                style={{ flexShrink: 0 }}
                aria-hidden="true"
              />
            ) : null}
            <span className="ds-temp-move-card__badge-text">{shortBadge}</span>
          </div>
          <div className="ds-course-card__header">{loan.organizationName}</div>
          <div className="ds-course-card__title">{loan.eventName}</div>
          <div className="ds-course-card__lecturer">
            {isPending
              ? `Booking: ${loan.organizationName}`
              : loan.bookingDate || loan.timeDisplay}
          </div>
        </div>
      );
    }

    const item = entry.data;
    const kind = item.bookingKind ?? 'temporary_approved';
    const isPending =
      kind === 'pj_pending' ||
      kind === 'pj_permanent_pending' ||
      kind === 'org_pending';
    const isOrg = kind === 'org_pending' || kind === 'org_approved';
    const bookerLabel = item.bookedBy ?? item.requesterName;

    const shortBadge =
      kind === 'pj_permanent_pending'
        ? 'Menunggu ACC'
        : kind === 'pj_pending'
          ? 'Menunggu ACC'
          : kind === 'org_pending'
            ? 'Menunggu ACC'
            : kind === 'org_approved'
              ? 'Acara Ormawa'
              : 'Pindah Sementara';

    const cardVariantClass = isPending
      ? 'ds-temp-move-card--pending'
      : isOrg
        ? 'ds-temp-move-card--org'
        : '';
    const badgeVariantClass = isPending
      ? 'ds-temp-move-card__badge--pending'
      : isOrg
        ? 'ds-temp-move-card__badge--org'
        : '';

    return (
      <div
        key={`temp-${kind}-${item.id}`}
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          setDetailOverlay(item);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            setDetailOverlay(item);
          }
        }}
        className={`ds-course-card ds-temp-move-card ${cardVariantClass}`.trim()}
        title={`${shortBadge}${item.targetDate ? ` (${item.targetDate})` : ''} • ${item.eventName ?? item.courseName} • ${isPending ? `Sedang dibooking oleh ${bookerLabel}` : bookerLabel} (Klik untuk detail)`}
      >
        <div className={`ds-temp-move-card__badge ${badgeVariantClass}`.trim()}>
          {isPending ? (
            <AlertCircle
              size={11}
              strokeWidth={2.5}
              style={{ flexShrink: 0 }}
              aria-hidden="true"
            />
          ) : null}
          <span className="ds-temp-move-card__badge-text">{shortBadge}</span>
        </div>
        {isOrg ? (
          <>
            <div className="ds-course-card__header">{item.requesterName}</div>
            <div className="ds-course-card__title">
              {item.eventName ?? item.courseName}
            </div>
            <div className="ds-course-card__lecturer">
              {item.targetDate || item.timeDisplay}
            </div>
          </>
        ) : (
          <>
            <div className="ds-course-card__header">
              {item.courseCode} •{' '}
              {formatSemesterKelas(item.semester, item.kelas)}
            </div>
            <div className="ds-course-card__title">{item.courseName}</div>
            <div className="ds-course-card__lecturer">
              {isPending
                ? `Booking: ${item.requesterName}`
                : item.targetDate || item.requesterName}
            </div>
          </>
        )}
      </div>
    );
  });
}
