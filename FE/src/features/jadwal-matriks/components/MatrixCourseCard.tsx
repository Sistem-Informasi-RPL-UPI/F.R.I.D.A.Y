import { createContext, memo, useContext } from 'react';
import {
  formatSemesterKelas,
  getProdiCardClass,
  matchesProdiFilter,
  type MataKuliah,
} from '../../../shared/jadwal';
import type { OccupiedSlot } from '../types';
import { getLecturerInitials } from '../utils/matrixFormatting';
import type { MatrixDragDrop } from '../hooks/useMatrixDragDrop';

export const MatrixHighlightContext = createContext<{
  highlightedCourseId: number | null;
  prodiFilter: string;
  matchedIds: ReadonlySet<number> | null;
}>({ highlightedCourseId: null, prodiFilter: 'ALL', matchedIds: null });

interface MatrixCourseCardProps {
  occ: OccupiedSlot;
  drag: MatrixDragDrop['handlers'];
  openCourseDetailModal: (course: MataKuliah) => void;
}
export function MatrixCourseCard(props: MatrixCourseCardProps) {
  const { highlightedCourseId, prodiFilter, matchedIds } = useContext(
    MatrixHighlightContext,
  );
  const { course } = props.occ;
  const isHighlighted =
    highlightedCourseId === course.id || matchedIds?.has(course.id);
  const isDimmed =
    !matchesProdiFilter(course.prodi, prodiFilter) || matchedIds !== null;
  return (
    <CourseCard
      {...props}
      emphasis={
        isHighlighted
          ? 'ds-course-card--highlight'
          : isDimmed
            ? 'ds-course-card--dimmed'
            : ''
      }
    />
  );
}

const CourseCard = memo(function CourseCard({
  occ,
  drag,
  openCourseDetailModal,
  emphasis,
}: MatrixCourseCardProps & { emphasis: string }) {
  const { handleDragStart, handleDragEnd } = drag;
  return (
    <div
      draggable
      onMouseDown={(e) => drag.handleMouseDown(e, occ.course)}
      onDragStart={(e) => handleDragStart(e, occ.course.id)}
      onDragEnd={handleDragEnd}
      onClick={() => openCourseDetailModal(occ.course)}
      className={`ds-course-card ${getProdiCardClass(occ.course.prodi)} ${emphasis}`}
      style={{
        height: '100%',
        minHeight: `${occ.segment.len * 58 - 8}px`,
      }}
    >
      <CourseDetails occ={occ} />
    </div>
  );
});

const CourseDetails = memo(function CourseDetails({
  occ,
}: {
  occ: OccupiedSlot;
}) {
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

  return (
    <>
      <span
        className="ds-course-card__prodi-tag"
        style={{ alignSelf: 'flex-start', maxWidth: '100%' }}
      >
        {occ.course.prodi}
      </span>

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

      <div className="ds-course-card__time">{occ.segment.timeDisplay}</div>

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
    </>
  );
});
