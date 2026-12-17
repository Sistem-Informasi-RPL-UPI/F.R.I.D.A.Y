import { BookOpen, Clock, MoreVertical } from 'lucide-react';
import {
  formatSemesterKelas,
  getProdiCardClass,
  getSegmentTimeRange,
  matchesProdiFilter,
  useJadwalStore,
  type MataKuliah,
} from '../../../shared/jadwal';
import type { OccupiedSlot } from '../types';
import { getLecturerInitials } from '../utils/matrixFormatting';
import type { MatrixFilterState } from '../hooks/useMatrixFilters';
import type { MatrixSearch } from '../hooks/useMatrixSearch';
import type { MatrixDragDrop } from '../hooks/useMatrixDragDrop';

interface MatrixCourseCardProps {
  occ: OccupiedSlot;
  filters: MatrixFilterState;
  search: MatrixSearch;
  drag: MatrixDragDrop;
  openCourseDetailModal: (course: MataKuliah) => void;
}
export function MatrixCourseCard({
  occ,
  filters,
  search,
  drag,
  openCourseDetailModal,
}: MatrixCourseCardProps) {
  const { pengaturanWaktu } = useJadwalStore();
  const { handleDragStart, handleDragEnd } = drag;
  const { normalizedMatrixQuery, matrixMatchedIds } = search;
  const { highlightedCourseId, prodiFilter } = filters;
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
  const activeDosenSuffix =
    occ.course.kodeDosen2 &&
    occ.course.activeDosenMode &&
    occ.course.activeDosenMode !== 'both'
      ? ` • ${
          occ.course.activeDosenMode === 'dosen1'
            ? occ.course.kodeDosen1
            : occ.course.kodeDosen2
        }`
      : '';

  const matchesProdi = matchesProdiFilter(occ.course.prodi, prodiFilter);
  const isHighlighted =
    highlightedCourseId === occ.course.id ||
    (normalizedMatrixQuery && matrixMatchedIds.has(occ.course.id));
  const isDimmed =
    !matchesProdi || (Boolean(normalizedMatrixQuery) && !isHighlighted);

  return (
    <div
      draggable
      onDragStart={(e) => handleDragStart(e, occ.course.id)}
      onDragEnd={handleDragEnd}
      onClick={() => openCourseDetailModal(occ.course)}
      className={`ds-course-card ${getProdiCardClass(occ.course.prodi)} ${
        isHighlighted
          ? 'ds-course-card--highlight'
          : isDimmed
            ? 'ds-course-card--dimmed'
            : ''
      }`}
      style={{
        height: '100%',
        minHeight: `${occ.segment.len * 58 - 8}px`,
      }}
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
          {activeDosenSuffix}
        </span>
      </div>
    </div>
  );
}
