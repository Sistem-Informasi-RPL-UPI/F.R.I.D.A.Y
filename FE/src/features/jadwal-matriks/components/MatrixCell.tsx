import { useState } from 'react';
import { matrixSlotKey } from '../utils/matrixFormatting';
import {
  type DayName,
  type MataKuliah,
  type TemporaryScheduleOverlay,
  type PengaturanWaktu,
} from '../../../shared/jadwal';
import type { MatrixFilterState } from '../hooks/useMatrixFilters';
import type { MatrixOccupancy } from '../hooks/useMatrixOccupancy';
import type { MatrixDragDrop, SlotHover } from '../hooks/useMatrixDragDrop';
import { MatrixCourseCard } from './MatrixCourseCard';
import { MatrixOverlayCard } from './MatrixOverlayCard';

export interface MatrixGridProps extends MatrixOccupancy {
  visibleDays: MatrixFilterState['visibleDays'];
  visibleRooms: MatrixFilterState['visibleRooms'];
  drag: MatrixDragDrop['handlers'];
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
  slotOccupancy,
  tempOccupancy,
  drag,
  openCourseDetailModal,
  setDetailOverlay,
}: MatrixCellProps) {
  const [hover, setHover] = useState<SlotHover>(null);
  const { handleSlotDragOver, handleSlotDrop } = drag;
  const isBreak = pos === 0;
  const rowKey = isBreak ? 'BREAK' : pos;
  const slotKey = matrixSlotKey(day, roomId, pos);
  const occ = slotOccupancy.get(slotKey);
  const tempOcc = night ? undefined : tempOccupancy.get(slotKey);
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

  const hoverClass = hover ? hoverClasses[hover] : '';
  const baseClass = isBreak
    ? 'ds-matrix-slot ds-matrix-break-cell'
    : 'ds-matrix-slot';
  return (
    <td
      ref={(node) =>
        drag.registerSlot(node, { day, roomId, basePos: pos, setHover, occ })
      }
      rowSpan={cellRowSpan}
      data-testid={`slot-${day}-${roomId}-${rowKey}`}
      className={`${baseClass} ${hoverClass}`.trim()}
      onDragOver={handleSlotDragOver}
      onDrop={handleSlotDrop}
    >
      {occ ? (
        <MatrixCourseCard
          occ={occ}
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
