import { BookOpen, Clock, MoreVertical } from 'lucide-react';
import {
  formatSemesterKelas,
  getProdiCardClass,
  getSegmentTimeRange,
  matchesProdiFilter,
  type MataKuliah,
  type PengaturanWaktu,
} from '../../../shared/jadwal';
import { getLecturerInitials } from '../utils/matrixFormatting';
import type { OccupiedSlot } from '../types';

export function PublicScheduleCourseCard({
  occ,
  pengaturanWaktu,
  prodiFilter,
  hasSearchQuery,
  matchedCourseIds,
  onSelect,
}: {
  occ: OccupiedSlot;
  pengaturanWaktu: PengaturanWaktu;
  prodiFilter: string;
  hasSearchQuery: boolean;
  matchedCourseIds: ReadonlySet<number>;
  onSelect: (course: MataKuliah) => void;
}) {
  const timeRangeLabel = getSegmentTimeRange(
    occ.segment.day,
    occ.segment.pos,
    occ.segment.len,
    pengaturanWaktu,
    Boolean(occ.segment.includeBreak),
  ).label;
  const dosen1Label =
    occ.course.dosen1?.nama ??
    occ.course.dosen1?.display ??
    occ.course.kodeDosen1 ??
    '-';
  const dosen2Label = occ.course.dosen2
    ? occ.course.dosen2.nama || occ.course.dosen2.display
    : null;

  const matchesProdi = matchesProdiFilter(occ.course.prodi, prodiFilter);
  const isHighlighted = hasSearchQuery && matchedCourseIds.has(occ.course.id);
  const isDimmed = !matchesProdi || (hasSearchQuery && !isHighlighted);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(occ.course)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(occ.course);
        }
      }}
      className={`ds-course-card ${getProdiCardClass(occ.course.prodi)} ${
        isHighlighted
          ? 'ds-course-card--highlight'
          : isDimmed
            ? 'ds-course-card--dimmed'
            : ''
      }`.trim()}
      style={{
        height: '100%',
        minHeight: `${occ.segment.len * 58 - 8}px`,
        cursor: 'pointer',
      }}
      title={`${occ.course.kode} — ${occ.course.nama} (${formatSemesterKelas(occ.course.semester, occ.course.kelas)}) • Klik untuk detail`}
    >
      <div className="ds-course-card__top-row">
        <span className="ds-course-card__icon-circle" aria-hidden="true">
          <BookOpen size={12} strokeWidth={2.2} />
        </span>
        <span className="ds-course-card__prodi-tag">{occ.course.prodi}</span>
        <MoreVertical
          size={13}
          strokeWidth={2}
          className="ds-course-card__more-icon"
          aria-hidden="true"
        />
      </div>

      <div
        className="ds-course-card__title"
        style={{
          WebkitLineClamp: occ.segment.len >= 3 ? 3 : 2,
        }}
      >
        {occ.course.nama}
      </div>

      <div className="ds-course-card__meta">
        {occ.course.kode} •{' '}
        {formatSemesterKelas(occ.course.semester, occ.course.kelas)} (
        {occ.segment.len} SKS)
      </div>

      <div className="ds-course-card__time">
        <Clock
          size={11}
          strokeWidth={2}
          className="ds-course-card__time-icon"
          aria-hidden="true"
        />
        <span>{timeRangeLabel}</span>
      </div>

      {(occ.segment.badgeLabel || occ.segment.includeBreak) && (
        <div className="ds-course-card__flags">
          {occ.segment.badgeLabel && (
            <span className="ds-course-card__flag">
              {occ.segment.badgeLabel} Terpisah
            </span>
          )}
          {occ.segment.includeBreak && (
            <span className="ds-course-card__flag ds-course-card__flag--warn">
              Tabrak Istirahat
            </span>
          )}
        </div>
      )}

      <div className="ds-course-card__footer">
        <div className="ds-course-card__avatars" aria-hidden="true">
          <span className="ds-course-card__avatar ds-course-card__avatar--1">
            {getLecturerInitials(dosen1Label)}
          </span>
          {dosen2Label && (
            <span className="ds-course-card__avatar ds-course-card__avatar--2">
              {getLecturerInitials(dosen2Label)}
            </span>
          )}
        </div>
        <span className="ds-course-card__lecturer">
          {dosen1Label}
          {dosen2Label ? ` / ${dosen2Label}` : ''}
        </span>
      </div>
    </div>
  );
}
