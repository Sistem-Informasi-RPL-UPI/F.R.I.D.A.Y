import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  getSegmentVisualSpan,
  KBK_ONLINE_ROOMS,
  KBK_POS_START,
  isKbkPos,
  useJadwalRooms,
  useJadwalTime,
  useJadwalPlacement,
  type DayName,
  type MataKuliah,
} from '../../../shared/jadwal';
import type { OccupiedSlot } from '../types';
import type { MatrixPlacement } from './useMatrixPlacement';
import { trackMatrixMouseDrag } from '../utils/matrixMouseDrag';

export type SlotHover = 'valid' | 'invalid' | 'split' | null;
type SetHover = (mode: SlotHover) => void;
interface SlotTarget {
  day: DayName;
  roomId: number;
  basePos: number;
  setHover: SetHover;
  occ?: OccupiedSlot;
}

export function useMatrixDragDrop(
  placement: MatrixPlacement,
  floatingAlert: string | null,
  setFloatingAlert: (message: string | null) => void,
) {
  const { pengaturanWaktu } = useJadwalTime();
  const { rooms } = useJadwalRooms();
  const { parkCourse } = useJadwalPlacement();
  const { evaluateSlotTarget, applyMoveToSlot } = placement;
  const activeCourse = useRef<number | null>(null);
  const cancelMouseDrag = useRef<(() => void) | null>(null);
  const dragPreview = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  // A multi-row cell can point to different positions within the same course.
  const lastTarget = useRef<{ setHover: SetHover; pos: number } | null>(null);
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

    const card = dragPreview.current?.getBoundingClientRect();
    if (
      card &&
      left < card.right &&
      left + width > card.left &&
      top < card.bottom &&
      top + height > card.top
    ) {
      if (card.bottom + height + 2 * PAD <= window.innerHeight) {
        top = card.bottom + PAD;
      } else if (card.top >= height + 2 * PAD) {
        top = card.top - height - PAD;
      } else {
        left =
          card.left > window.innerWidth / 2
            ? PAD
            : window.innerWidth - width - PAD;
      }
    }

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
  }, [floatingAlert, isDragging, positionFloatingAlert]);

  const clearHover = useCallback(() => {
    if (dragPreview.current) delete dragPreview.current.dataset.destination;
    lastTarget.current?.setHover(null);
    lastTarget.current = null;
  }, []);

  useLayoutEffect(() => clearHover, [clearHover, evaluateSlotTarget]);

  const handleDragStart = useCallback(
    (e: DragEvent, courseId: number) => {
      clearHover();
      if (e.clientX > 0 || e.clientY > 0) {
        lastCursorRef.current = { x: e.clientX, y: e.clientY };
      }
      activeCourse.current = courseId;
      setIsDragging(true);
      e.dataTransfer.setData('text/plain', String(courseId));
      e.dataTransfer.effectAllowed = 'move';
    },
    [clearHover],
  );

  const handleDragEnd = useCallback(() => {
    activeCourse.current = null;
    setIsDragging(false);
    clearHover();
  }, [clearHover]);

  const handlers = useMemo(() => {
    const slots = new WeakMap<HTMLTableCellElement, SlotTarget>();
    function registerSlot(node: HTMLTableCellElement | null, slot: SlotTarget) {
      if (node) slots.set(node, slot);
    }

    function getTargetPos(
      cell: HTMLTableCellElement,
      clientY: number,
      { basePos, occ }: SlotTarget,
    ): number {
      if (!occ || occ.segment.len <= 1) {
        return basePos;
      }
      const rect = cell.getBoundingClientRect();
      if (!rect.height || rect.height <= 0) {
        return basePos;
      }
      const relY = Math.max(0, clientY - rect.top);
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

    function hoverSlot(
      cell: HTMLTableCellElement,
      clientY: number,
      activeId: number,
    ) {
      const slot = slots.get(cell);
      if (!slot) return;
      const { day, roomId, setHover } = slot;
      const pos = getTargetPos(cell, clientY, slot);
      const previous = lastTarget.current;
      if (previous?.setHover === setHover && previous.pos === pos) return;
      if (previous?.setHover !== setHover) previous?.setHover(null);
      lastTarget.current = { setHover, pos };

      const evaluation = evaluateSlotTarget(activeId, day, roomId, pos);
      const preview = dragPreview.current;
      if (preview) {
        const swap = 'swapTargetId' in evaluation && evaluation.swapTargetId;
        const start = swap && slot.occ ? slot.occ.segment.pos : pos;
        const room = (isKbkPos(start) ? KBK_ONLINE_ROOMS : rooms).find(
          (r) => r.id === roomId,
        );
        const position =
          start === 0
            ? 'Istirahat'
            : isKbkPos(start)
              ? `M${start - KBK_POS_START + 1}`
              : `Pos ${start}`;
        const action =
          evaluation.mode === 'invalid'
            ? 'Ditolak'
            : swap
              ? 'Tukar'
              : evaluation.mode === 'split'
                ? 'Konfirmasi'
                : 'Tujuan';
        preview.dataset.destination = `${action} · ${day} · ${room?.kode ?? roomId} · ${position}`;
      }
      setHover(evaluation.mode);
      setFloatingAlert(
        evaluation.mode === 'invalid' ? (evaluation.reason ?? null) : null,
      );
    }

    function dropSlot(
      cell: HTMLTableCellElement,
      clientY: number,
      activeId: number,
    ) {
      const slot = slots.get(cell);
      if (!slot) return;
      applyMoveToSlot(
        activeId,
        slot.day,
        slot.roomId,
        getTargetPos(cell, clientY, slot),
      );
    }

    function handleSlotDragOver(e: DragEvent<HTMLTableCellElement>) {
      e.preventDefault();
      const id =
        activeCourse.current ?? Number(e.dataTransfer.getData('text/plain'));
      if (id) hoverSlot(e.currentTarget, e.clientY, id);
    }

    function handleSlotDrop(e: DragEvent<HTMLTableCellElement>) {
      e.preventDefault();
      if (e.clientX > 0 || e.clientY > 0) {
        lastCursorRef.current = { x: e.clientX, y: e.clientY };
      }
      const activeId =
        activeCourse.current ?? Number(e.dataTransfer.getData('text/plain'));
      handleDragEnd();

      if (activeId) dropSlot(e.currentTarget, e.clientY, activeId);
    }

    function handleMouseDown(
      e: ReactMouseEvent<HTMLDivElement>,
      course: MataKuliah,
    ) {
      if (e.button !== 0) return;
      e.preventDefault();
      cancelMouseDrag.current?.();
      cancelMouseDrag.current = trackMatrixMouseDrag(
        e.nativeEvent,
        e.currentTarget,
        {
          start(preview) {
            dragPreview.current = preview;
            activeCourse.current = course.id;
            setIsDragging(true);
            setFloatingAlert(null);
          },
          hover(target, x, y) {
            lastCursorRef.current = { x, y };
            const cell =
              target?.closest<HTMLTableCellElement>('td.ds-matrix-slot');
            if (cell) {
              hoverSlot(cell, y, course.id);
              if (floatingAlertRef.current) positionFloatingAlert(x, y);
            } else if (lastTarget.current) {
              clearHover();
              setFloatingAlert(null);
            }
          },
          drop(target, y) {
            const cell =
              target?.closest<HTMLTableCellElement>('td.ds-matrix-slot');
            if (cell) dropSlot(cell, y, course.id);
            else if (
              target?.closest('[data-matrix-parking]') &&
              course.segments.length
            ) {
              parkCourse(course.id, 'Dikembalikan ke panel parkir oleh Admin');
            }
          },
          end() {
            dragPreview.current = null;
            cancelMouseDrag.current = null;
            if (activeCourse.current !== null) {
              handleDragEnd();
              setFloatingAlert(null);
            }
          },
        },
      );
    }

    return {
      handleMouseDown,
      registerSlot,
      handleDragStart,
      handleDragEnd,
      handleSlotDragOver,
      handleSlotDrop,
    };
  }, [
    pengaturanWaktu,
    rooms,
    evaluateSlotTarget,
    applyMoveToSlot,
    setFloatingAlert,
    handleDragStart,
    handleDragEnd,
    clearHover,
    parkCourse,
    positionFloatingAlert,
  ]);

  useLayoutEffect(() => () => cancelMouseDrag.current?.(), [handlers]);

  function handleDropToPark(e: DragEvent) {
    e.preventDefault();
    const activeId =
      activeCourse.current ?? Number(e.dataTransfer.getData('text/plain'));
    handleDragEnd();
    if (!activeId) return;
    parkCourse(activeId, 'Dikembalikan ke panel parkir oleh Admin');
  }

  return {
    isDragging,
    floatingAlertRef,
    handlers,
    clearHover,
    handleDropToPark,
  };
}
export type MatrixDragDrop = ReturnType<typeof useMatrixDragDrop>;
