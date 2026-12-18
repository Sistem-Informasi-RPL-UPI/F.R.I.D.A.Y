import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  KBK_ONLINE_ROOMS,
  KBK_POS_START,
  useJadwalCourses,
  useJadwalRooms,
  useJadwalTime,
  useJadwalHistory,
  useJadwalPlacement,
  type DayName,
  type MataKuliah,
} from '../../../shared/jadwal';
import type { PendingSplitConfirmation, SlotOccupancy } from '../types';
import { getPlacementHints } from '../utils/placementHints';
import { validateSlotTarget } from '../utils/slotValidation';

export function useMatrixPlacement(
  slotOccupancy: SlotOccupancy,
  setFloatingAlert: (message: string | null) => void,
) {
  const { readyCourses } = useJadwalCourses();
  const { rooms } = useJadwalRooms();
  const { pengaturanWaktu } = useJadwalTime();
  const { lastUndoMessage, undoLastScheduleAction } = useJadwalHistory();
  const { validatePlacement, placeCourse, relocateAndPlace, swapCourses } =
    useJadwalPlacement();
  const [pendingSplit, setPendingSplit] =
    useState<PendingSplitConfirmation | null>(null);
  const [detailCourseId, setDetailCourseId] = useState<number | null>(null);
  const detailCourse = useMemo(
    () =>
      detailCourseId === null
        ? null
        : (readyCourses.find((c) => c.id === detailCourseId) ?? null),
    [detailCourseId, readyCourses],
  );
  const setDetailCourse = useCallback(
    (mk: MataKuliah | null) => setDetailCourseId(mk ? mk.id : null),
    [],
  );
  const prevUndoMsgRef = useRef<string | null>(lastUndoMessage);
  const suppressNextUndoToastRef = useRef(false);
  useEffect(() => {
    if (lastUndoMessage && lastUndoMessage !== prevUndoMsgRef.current) {
      if (suppressNextUndoToastRef.current) {
        suppressNextUndoToastRef.current = false;
      } else {
        toast.info(lastUndoMessage);
      }
    }
    prevUndoMsgRef.current = lastUndoMessage;
  }, [lastUndoMessage]);
  useEffect(() => {
    if (!detailCourseId && !pendingSplit) return;
    const handleEscClose = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (pendingSplit) {
          setPendingSplit(null);
        } else if (detailCourseId !== null) {
          setDetailCourseId(null);
        }
      }
    };
    document.addEventListener('keydown', handleEscClose);
    return () => document.removeEventListener('keydown', handleEscClose);
  }, [detailCourseId, pendingSplit]);

  // Quick placement inside detail modal (also enables keyboard/button placement)
  const [quickDay, setQuickDay] = useState<DayName>('SENIN');
  const [quickRoom, setQuickRoom] = useState<number>(1);
  const [quickPos, setQuickPos] = useState<number>(1);

  // FR-X7: Ctrl+Z keyboard shortcut for Undo
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undoLastScheduleAction();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoLastScheduleAction]);

  const evaluateSlotTarget = useCallback(
    (sourceCourseId: number, day: DayName, roomId: number, pos: number) => {
      return validateSlotTarget(
        { readyCourses, rooms, validatePlacement },
        slotOccupancy,
        sourceCourseId,
        day,
        roomId,
        pos,
      );
    },
    [readyCourses, rooms, validatePlacement, slotOccupancy],
  );
  const applyMoveToSlot = useCallback(
    (courseId: number, day: DayName, roomId: number, pos: number) => {
      const sourceCourse = readyCourses.find((c) => c.id === courseId);
      if (!sourceCourse) return;

      const evaluation = evaluateSlotTarget(courseId, day, roomId, pos);
      if (evaluation.mode === 'invalid') {
        setFloatingAlert(
          evaluation.reason ?? 'Penempatan jadwal ditolak karena konflik.',
        );
        return;
      }

      if (evaluation.mode === 'split' && evaluation.crashProposal) {
        setPendingSplit({
          course: sourceCourse,
          splitProposal: evaluation.splitProposal,
          splitValid: evaluation.splitValid,
          splitReason: evaluation.splitReason,
          crashProposal: evaluation.crashProposal,
          crashValid: evaluation.crashValid,
          crashReason: evaluation.crashReason,
          message: evaluation.splitMessage,
        });
        setDetailCourse(null);
        return;
      }

      if ('swapTargetId' in evaluation && evaluation.swapTargetId) {
        const swapRes = swapCourses(courseId, evaluation.swapTargetId);
        if (!swapRes.valid) {
          setFloatingAlert(swapRes.reason ?? 'Gagal menukar mata kuliah.');
        } else {
          setFloatingAlert(null);
          setDetailCourse(null);
        }
        return;
      }

      const res = placeCourse(courseId, [
        { day, room: roomId, pos, len: Math.max(1, sourceCourse.sks) },
      ]);
      if (!res.valid) {
        setFloatingAlert(res.reason ?? 'Penempatan jadwal ditolak.');
      } else {
        setFloatingAlert(null);
        setDetailCourse(null);
      }
    },
    [
      readyCourses,
      evaluateSlotTarget,
      setFloatingAlert,
      setDetailCourse,
      swapCourses,
      placeCourse,
    ],
  );

  function handleConfirmBreakSplit() {
    if (!pendingSplit || !pendingSplit.splitValid) return;
    suppressNextUndoToastRef.current = true;
    const res = placeCourse(
      pendingSplit.course.id,
      pendingSplit.splitProposal,
      true,
    );
    if (!res.valid) {
      suppressNextUndoToastRef.current = false;
      setFloatingAlert(
        res.reason ?? 'Gagal memecah mata kuliah di jam istirahat.',
      );
    } else {
      setFloatingAlert(null);
      toast.success('Jadwal Dipecah di Jam Istirahat', {
        description:
          pendingSplit.splitProposal.length > 1
            ? `MK ${pendingSplit.course.kode} dipecah sebelum & sesudah istirahat.`
            : `MK ${pendingSplit.course.kode} dilompati dan ditempatkan setelah istirahat.`,
      });
    }
    setPendingSplit(null);
  }

  function handleConfirmBreakCrash() {
    if (!pendingSplit || !pendingSplit.crashValid) return;
    suppressNextUndoToastRef.current = true;
    const res = placeCourse(
      pendingSplit.course.id,
      pendingSplit.crashProposal,
      true,
    );
    if (!res.valid) {
      suppressNextUndoToastRef.current = false;
      setFloatingAlert(
        res.reason ?? 'Gagal menempatkan mata kuliah menabrak jam istirahat.',
      );
    } else {
      setFloatingAlert(null);
      toast.success('Jadwal Ditempatkan', {
        description: `MK ${pendingSplit.course.kode} ditempatkan menabrak jam istirahat (istirahat dihitung 1 SKS).`,
      });
    }
    setPendingSplit(null);
  }

  const openCourseDetailModal = useCallback(
    (mk: MataKuliah) => {
      setDetailCourse(mk);
      const firstSeg = mk.segments[0];
      if (firstSeg) {
        setQuickDay(firstSeg.day);
        setQuickRoom(firstSeg.room);
        setQuickPos(firstSeg.pos);
      } else if (mk.kebutuhanRuang === 'Online') {
        setQuickDay('SENIN');
        setQuickRoom(KBK_ONLINE_ROOMS[0]!.id);
        setQuickPos(KBK_POS_START);
      } else {
        setQuickDay('SENIN');
        setQuickRoom(1);
        setQuickPos(1);
      }
    },
    [setDetailCourse],
  );

  const placementHints = useMemo(
    () =>
      getPlacementHints(
        detailCourse,
        pengaturanWaktu,
        rooms,
        slotOccupancy,
        validatePlacement,
      ),
    [detailCourse, pengaturanWaktu, rooms, slotOccupancy, validatePlacement],
  );

  function applyPlacementHint(hint: (typeof placementHints)[number]) {
    if (!detailCourse) return;
    suppressNextUndoToastRef.current = true;
    const target = [
      {
        day: hint.day,
        room: hint.roomId,
        pos: hint.pos,
        len: Math.max(1, detailCourse.sks),
      },
    ];
    const move = hint.relocateTarget;
    const res =
      hint.kind === 'relocate' && move
        ? relocateAndPlace(detailCourse.id, target, move.courseId, [
            { day: move.day, room: move.roomId, pos: move.pos, len: move.len },
          ])
        : placeCourse(detailCourse.id, target, false, hint.displacedIds);
    if (res.valid) {
      setDetailCourse(null);
      setFloatingAlert(null);
      toast.success(
        hint.kind === 'relocate' && hint.relocateTarget
          ? 'Relokasi Berhasil'
          : 'Slot Berhasil Ditempatkan',
        {
          description:
            hint.kind === 'relocate' && hint.relocateTarget
              ? `${detailCourse.kode} masuk ke ${hint.day} ${hint.roomKode} Pos ${hint.pos}, dan ${hint.displacedSummary} pindah ke ${hint.relocateTarget.day} ${hint.relocateTarget.roomKode} Pos ${hint.relocateTarget.pos}.`
              : `MK ${detailCourse.kode} ditempatkan di ${hint.day} ${hint.roomKode} Pos ${hint.pos}.`,
        },
      );
    } else {
      suppressNextUndoToastRef.current = false;
      setFloatingAlert(res.reason ?? 'Gagal menempatkan slot.');
    }
  }
  return {
    pendingSplit,
    setPendingSplit,
    detailCourse,
    setDetailCourse,
    applyPlacementHint,
    quickDay,
    setQuickDay,
    quickRoom,
    setQuickRoom,
    quickPos,
    setQuickPos,
    evaluateSlotTarget,
    applyMoveToSlot,
    handleConfirmBreakSplit,
    handleConfirmBreakCrash,
    openCourseDetailModal,
    placementHints,
  };
}
export type MatrixPlacement = ReturnType<typeof useMatrixPlacement>;
