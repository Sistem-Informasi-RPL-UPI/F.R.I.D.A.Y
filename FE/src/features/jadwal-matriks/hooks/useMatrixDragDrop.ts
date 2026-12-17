import { matrixSlotKey } from '../utils/matrixFormatting';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import {
  getSegmentVisualSpan,
  useJadwalTime,
  useJadwalPlacement,
  type DayName,
} from '../../../shared/jadwal';
import type { OccupiedSlot } from '../types';
import type { MatrixPlacement } from './useMatrixPlacement';

export function useMatrixDragDrop(
  placement: MatrixPlacement,
  floatingAlert: string | null,
  setFloatingAlert: (message: string | null) => void,
) {
  const { pengaturanWaktu } = useJadwalTime();
  const { parkCourse } = useJadwalPlacement();
  const { evaluateSlotTarget, applyMoveToSlot } = placement;
  const [draggedCourseId, setDraggedCourseId] = useState<number | null>(null);
  const [hoveredSlotKey, setHoveredSlotKey] = useState<string | null>(null);
  const [hoveredState, setHoveredState] = useState<
    'valid' | 'invalid' | 'split' | null
  >(null);
  const floatingAlertRef = useRef<HTMLDivElement | null>(null);
  const lastCursorRef = useRef<{ x: number; y: number } | null>(null);

  const positionFloatingAlert = useCallback((x: number, y: number) => {
    if (x <= 0 && y <= 0) return;
    lastCursorRef.current = { x, y };
    const el = floatingAlertRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const width = rect.width || 340;
    const height = rect.height || 100;
    const OFFSET_X = 18;
    const OFFSET_Y = 18;
    const PAD = 12;

    let left = x + OFFSET_X;
    if (left + width > window.innerWidth - PAD) {
      left = x - OFFSET_X - width;
    }
    left = Math.min(
      Math.max(PAD, left),
      Math.max(PAD, window.innerWidth - width - PAD),
    );

    let top = y + OFFSET_Y;
    if (top + height > window.innerHeight - PAD) {
      top = y - OFFSET_Y - height;
    }
    top = Math.min(
      Math.max(PAD, top),
      Math.max(PAD, window.innerHeight - height - PAD),
    );

    el.style.top = '0px';
    el.style.left = '0px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }, []);

  useEffect(() => {
    function handleWindowMouseMove(e: MouseEvent) {
      if (e.clientX <= 0 && e.clientY <= 0) return;
      lastCursorRef.current = { x: e.clientX, y: e.clientY };
    }

    function handleWindowDragOver(e: globalThis.DragEvent) {
      if (e.clientX <= 0 && e.clientY <= 0) return;
      lastCursorRef.current = { x: e.clientX, y: e.clientY };
      if (floatingAlertRef.current) {
        positionFloatingAlert(e.clientX, e.clientY);
      }
    }

    window.addEventListener('mousemove', handleWindowMouseMove, {
      passive: true,
    });
    window.addEventListener('dragover', handleWindowDragOver, {
      passive: true,
    });
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('dragover', handleWindowDragOver);
    };
  }, [positionFloatingAlert]);

  useLayoutEffect(() => {
    if (!floatingAlert || !lastCursorRef.current) return;
    positionFloatingAlert(lastCursorRef.current.x, lastCursorRef.current.y);
  }, [floatingAlert, draggedCourseId, positionFloatingAlert]);
  function handleDragStart(e: DragEvent, courseId: number) {
    if (e.clientX > 0 || e.clientY > 0) {
      lastCursorRef.current = { x: e.clientX, y: e.clientY };
    }
    setDraggedCourseId(courseId);
    e.dataTransfer.setData('text/plain', String(courseId));
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDragEnd() {
    setDraggedCourseId(null);
    setHoveredSlotKey(null);
    setHoveredState(null);
  }

  function getTargetPosFromDragEvent(
    e: DragEvent<HTMLTableCellElement>,
    basePos: number,
    occ: OccupiedSlot | undefined,
  ): number {
    if (!occ || occ.segment.len <= 1) {
      return basePos;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.height || rect.height <= 0) {
      return basePos;
    }
    const relY = Math.max(0, e.clientY - rect.top);
    const subRowHeight = rect.height / occ.segment.len;
    const offset = Math.min(
      occ.segment.len - 1,
      Math.max(0, Math.floor(relY / subRowHeight)),
    );
    const span = getSegmentVisualSpan(
      occ.segment.day,
      occ.segment.pos,
      occ.segment.len,
      Boolean(occ.segment.includeBreak),
      pengaturanWaktu,
    );
    const targetSlot = span.occupiedSlots[offset];
    if (!targetSlot) {
      return basePos;
    }
    return targetSlot.isBreak ? 0 : (targetSlot.pos ?? basePos);
  }

  function handleSlotDragOver(
    e: DragEvent<HTMLTableCellElement>,
    day: DayName,
    roomId: number,
    basePos: number,
    occ?: OccupiedSlot,
  ) {
    e.preventDefault();
    const activeId =
      draggedCourseId ?? Number(e.dataTransfer.getData('text/plain'));
    if (!activeId) return;

    const pos = getTargetPosFromDragEvent(e, basePos, occ);
    const slotKey = matrixSlotKey(day, roomId, pos);
    setHoveredSlotKey(slotKey);

    const evaluation = evaluateSlotTarget(activeId, day, roomId, pos);
    setHoveredState(evaluation.mode);

    if (evaluation.mode === 'invalid' && evaluation.reason) {
      setFloatingAlert(evaluation.reason);
      positionFloatingAlert(e.clientX, e.clientY);
    } else {
      setFloatingAlert(null);
    }
  }

  function handleSlotDrop(
    e: DragEvent<HTMLTableCellElement>,
    day: DayName,
    roomId: number,
    basePos: number,
    occ?: OccupiedSlot,
  ) {
    e.preventDefault();
    if (e.clientX > 0 || e.clientY > 0) {
      lastCursorRef.current = { x: e.clientX, y: e.clientY };
    }
    const activeId =
      draggedCourseId ?? Number(e.dataTransfer.getData('text/plain'));
    const pos = getTargetPosFromDragEvent(e, basePos, occ);
    setHoveredSlotKey(null);
    setHoveredState(null);
    setDraggedCourseId(null);

    if (!activeId) return;
    applyMoveToSlot(activeId, day, roomId, pos);
  }

  function handleDropToPark(e: DragEvent) {
    e.preventDefault();
    const activeId =
      draggedCourseId ?? Number(e.dataTransfer.getData('text/plain'));
    setHoveredSlotKey(null);
    setHoveredState(null);
    setDraggedCourseId(null);
    if (!activeId) return;
    parkCourse(activeId, 'Dikembalikan ke panel parkir oleh Admin');
  }

  return {
    hoveredState,
    hoveredSlotKey,
    draggedCourseId,
    floatingAlertRef,
    handleDragStart,
    handleDragEnd,
    handleSlotDragOver,
    handleSlotDrop,
    handleDropToPark,
  };
}
export type MatrixDragDrop = ReturnType<typeof useMatrixDragDrop>;
