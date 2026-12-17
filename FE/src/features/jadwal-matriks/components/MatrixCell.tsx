import { matrixSlotKey } from '../utils/matrixFormatting';
import {
  getSegmentVisualSpan,
  type DayName,
  type MataKuliah,
  type TemporaryScheduleOverlay,
  type PengaturanWaktu,
} from '../../../shared/jadwal';
import type { MatrixFilterState } from '../hooks/useMatrixFilters';
import type { MatrixSearch } from '../hooks/useMatrixSearch';
import type { MatrixOccupancy } from '../hooks/useMatrixOccupancy';
import type { MatrixDragDrop } from '../hooks/useMatrixDragDrop';
import { MatrixCourseCard } from './MatrixCourseCard';
import { MatrixOverlayCard } from './MatrixOverlayCard';

export interface MatrixGridProps {
  filters: MatrixFilterState;
  search: MatrixSearch;
  occupancy: MatrixOccupancy;
  drag: MatrixDragDrop;
  openCourseDetailModal: (course: MataKuliah) => void;
  setDetailOverlay: (item: TemporaryScheduleOverlay | null) => void;
  pengaturanWaktu: PengaturanWaktu;
}

interface MatrixCellProps extends MatrixGridProps {
  day: DayName;
  roomId: number;
  pos: number;
  night?: boolean;
}

export function MatrixCell({
  day,
  roomId,
  pos,
  night = false,
  filters,
  search,
  occupancy,
  drag,
  openCourseDetailModal,
  setDetailOverlay,
  pengaturanWaktu,
}: MatrixCellProps) {
  const { hoveredSlotKey, hoveredState, handleSlotDragOver, handleSlotDrop } =
    drag;
  const isBreak = pos === 0;
  const rowKey = isBreak ? 'BREAK' : pos;
  const slotKey = matrixSlotKey(day, roomId, pos);
  const occ = occupancy.slotOccupancy.get(slotKey);
  const tempOcc = night ? undefined : occupancy.tempOccupancy.get(slotKey);
  if (occ && !occ.isStart) {
    return null;
  }
  if (
    !occ &&
    tempOcc &&
    tempOcc.startItems.length === 0 &&
    tempOcc.coveredByStart
  ) {
    return null;
  }
  const hasTempStart = (tempOcc?.startItems.length ?? 0) > 0;
  const cellRowSpan = occ
    ? occ.segment.len
    : hasTempStart
      ? tempOcc?.maxSpanLen
      : undefined;

  const isHovered = occ
    ? getSegmentVisualSpan(
        occ.segment.day,
        occ.segment.pos,
        occ.segment.len,
        night ? false : Boolean(occ.segment.includeBreak),
        pengaturanWaktu,
      ).occupiedSlots.some(
        (row) =>
          matrixSlotKey(
            day,
            occ.segment.room,
            !night && row.isBreak ? 'BREAK' : row.pos,
          ) === hoveredSlotKey,
      )
    : hoveredSlotKey === slotKey;
  const hoverClass =
    isHovered && hoveredState ? hoverClasses[hoveredState] : '';
  const baseClass = isBreak
    ? 'ds-matrix-slot ds-matrix-break-cell'
    : 'ds-matrix-slot';
  return (
    <td
      rowSpan={cellRowSpan}
      data-testid={`slot-${day}-${roomId}-${rowKey}`}
      className={`${baseClass} ${hoverClass}`.trim()}
      onDragOver={(e) => handleSlotDragOver(e, day, roomId, pos, occ)}
      onDrop={(e) => handleSlotDrop(e, day, roomId, pos, occ)}
    >
      {occ ? (
        <MatrixCourseCard
          occ={occ}
          filters={filters}
          search={search}
          drag={drag}
          openCourseDetailModal={openCourseDetailModal}
        />
      ) : null}
      {hasTempStart && tempOcc ? (
        <MatrixOverlayCard
          items={tempOcc.startItems}
          setDetailOverlay={setDetailOverlay}
        />
      ) : null}
      {isBreak && !occ && !hasTempStart ? (
        <span className="ds-matrix-break-label">ISTIRAHAT</span>
      ) : null}
    </td>
  );
}

const hoverClasses = {
  valid: 'ds-matrix-slot--valid',
  invalid: 'ds-matrix-slot--invalid',
  split: 'ds-matrix-slot--split',
};
