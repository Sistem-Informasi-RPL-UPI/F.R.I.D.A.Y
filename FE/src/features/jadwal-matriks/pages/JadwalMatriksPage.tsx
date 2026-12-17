import {
  AlertCircle,
  BookOpen,
  Calendar,
  ChevronDown,
  Clock,
  Download,
  FileCode2,
  FileSpreadsheet,
  Moon,
  MoreVertical,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';

import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import {
  ALL_DAYS,
  buildDayTimeSlots,
  buildFullMatrixCsv,
  buildFullMatrixXlsx,
  buildKbkNightTimeSlots,
  buildOfflineHtmlDocument,
  exportMatrixImage,
  formatSegmentPosLabel,
  formatSemesterKelas,
  getEffectiveDosenCodes,
  getMorningMaxPos,
  getProdiCardClass,
  getSegmentTimeRange,
  getSegmentVisualSpan,
  getTotalPosForDay,
  isKbkPos,
  isKbkRoom,
  KBK_ONLINE_ROOMS,
  KBK_POS_END,
  KBK_POS_START,
  matchesProdiFilter,
  sortMatrixRooms,
  triggerBlobDownload,
  useJadwalStore,
  type ActiveDosenMode,
  type CandidateSegmentInput,
  type DayName,
  type JadwalSegmen,
  type MataKuliah,
  type RoomLoanOverlay,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';
import {
  Alert,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';

function getLecturerInitials(name: string): string {
  const cleaned = name
    .replace(/^(Dr\.|Drs\.|Prof\.|Ir\.|H\.|Hj\.)\s*/gi, '')
    .replace(/,.*$/, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DS';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

type BuildingFilter =
  'ALL' | 'Gedung B' | 'Gedung E' | 'Smart Class & Lab' | 'Ruang Peminjaman';

type MatrixOverlayItem =
  | { kind: 'temp'; data: TemporaryScheduleOverlay }
  | { kind: 'loan'; data: RoomLoanOverlay };

interface PendingSplitConfirmation {
  course: MataKuliah;
  splitProposal: CandidateSegmentInput[];
  splitValid: boolean;
  splitReason: string | null;
  crashProposal: [CandidateSegmentInput];
  crashValid: boolean;
  crashReason: string | null;
  message: string;
}

export function JadwalMatriksPage() {
  const [searchParams] = useSearchParams();
  const {
    rooms,
    dosenList,
    readyCourses,
    parkedCourses,
    temporaryChanges,
    roomLoans,
    pengaturanWaktu,
    strictConflictValidation,
    dedicatedLabRouting,
    canUndo,
    lastUndoMessage,
    setStrictConflictValidation,
    setDedicatedLabRouting,
    validatePlacement,
    placeCourse,
    relocateAndPlace,
    parkCourse,
    setCourseActiveDosenMode,
    swapCourses,
    undoLastScheduleAction,
    generateSchedule,
    refreshFromBackend,
  } = useJadwalStore();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshFromBackend();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshFromBackend]);

  const paramDay = useMemo<'ALL' | DayName>(() => {
    const param = (searchParams.get('hari') ?? '').toUpperCase();
    return ALL_DAYS.includes(param as DayName) ? (param as DayName) : 'ALL';
  }, [searchParams]);

  const paramBuilding = useMemo<BuildingFilter>(() => {
    const param = searchParams.get('gedung');
    if (
      param === 'Gedung B' ||
      param === 'Gedung E' ||
      param === 'Smart Class & Lab' ||
      param === 'Ruang Peminjaman'
    ) {
      return param;
    }
    return 'ALL';
  }, [searchParams]);

  const highlightedCourseId = useMemo<number | null>(() => {
    const h = Number(searchParams.get('highlight'));
    return Number.isFinite(h) && h > 0 ? h : null;
  }, [searchParams]);

  const [dayOverride, setDayFilter] = useState<'ALL' | DayName | null>(null);
  const [buildingOverride, setBuildingFilter] = useState<BuildingFilter | null>(
    null,
  );

  const dayFilter = dayOverride ?? paramDay;
  const buildingFilter = buildingOverride ?? paramBuilding;

  const [parkSearch, setParkSearch] = useState('');
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matchCursor, setMatchCursor] = useState(0);
  const [draggedCourseId, setDraggedCourseId] = useState<number | null>(null);
  const [hoveredSlotKey, setHoveredSlotKey] = useState<string | null>(null);
  const [hoveredState, setHoveredState] = useState<
    'valid' | 'invalid' | 'split' | null
  >(null);
  const [floatingAlert, setFloatingAlert] = useState<string | null>(null);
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
  const setDetailCourse = (mk: MataKuliah | null) =>
    setDetailCourseId(mk ? mk.id : null);
  const [prodiFilter, setProdiFilter] = useState<string>('ALL');
  const [detailOverlay, setDetailOverlay] =
    useState<TemporaryScheduleOverlay | null>(null);
  const prevUndoMsgRef = useRef<string | null>(lastUndoMessage);
  const suppressNextUndoToastRef = useRef(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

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
  const [showFilterOptions, setShowFilterOptions] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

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

  const matrixRooms = useMemo(() => sortMatrixRooms(rooms), [rooms]);

  const visibleRooms = useMemo(() => {
    if (buildingFilter === 'ALL') return matrixRooms;
    return matrixRooms.filter((r) => r.gedung === buildingFilter);
  }, [buildingFilter, matrixRooms]);

  const visibleDays = useMemo(() => {
    if (dayFilter === 'ALL') return ALL_DAYS;
    return [dayFilter];
  }, [dayFilter]);

  const kbkNightSlots = useMemo(
    () => buildKbkNightTimeSlots(pengaturanWaktu),
    [pengaturanWaktu],
  );

  const kbkScheduledCount = useMemo(
    () =>
      readyCourses.filter((c) => c.segments.some((s) => isKbkRoom(s.room)))
        .length,
    [readyCourses],
  );

  const filteredParked = useMemo(() => {
    const q = parkSearch.trim().toLowerCase();
    return parkedCourses.filter((c) => {
      if (!matchesProdiFilter(c.prodi, prodiFilter)) return false;
      if (!q) return true;
      return (
        c.kode.toLowerCase().includes(q) ||
        c.nama.toLowerCase().includes(q) ||
        c.prodi.toLowerCase().includes(q) ||
        c.kelas.toLowerCase().includes(q) ||
        (c.dosen1?.display.toLowerCase().includes(q) ?? false)
      );
    });
  }, [parkSearch, parkedCourses, prodiFilter]);

  const prodiScheduledCount = useMemo(
    () =>
      readyCourses.filter(
        (c) =>
          c.segments.length > 0 && matchesProdiFilter(c.prodi, prodiFilter),
      ).length,
    [prodiFilter, readyCourses],
  );

  const normalizedMatrixQuery = matrixSearch.trim().toLowerCase();

  const matrixMatchedCourses = useMemo(() => {
    if (!normalizedMatrixQuery) return [];
    return readyCourses.filter((c) => {
      if (c.segments.length === 0) return false;
      if (!matchesProdiFilter(c.prodi, prodiFilter)) return false;
      const semKelas = formatSemesterKelas(c.semester, c.kelas).toLowerCase();
      const haystack = [
        c.kode,
        c.nama,
        c.prodi,
        c.kelas,
        semKelas,
        c.dosen1?.display ?? '',
        c.dosen2?.display ?? '',
        c.ruangDisplay,
        c.hariDisplay,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedMatrixQuery);
    });
  }, [normalizedMatrixQuery, prodiFilter, readyCourses]);

  const matrixMatchedIds = useMemo(
    () => new Set(matrixMatchedCourses.map((c) => c.id)),
    [matrixMatchedCourses],
  );

  function jumpToMatrixMatch(nextIndex?: number) {
    if (matrixMatchedCourses.length === 0) return;
    const idx =
      (((nextIndex ?? matchCursor) % matrixMatchedCourses.length) +
        matrixMatchedCourses.length) %
      matrixMatchedCourses.length;
    setMatchCursor(idx);
    const targetCourse = matrixMatchedCourses[idx];
    const seg = targetCourse?.segments[0];
    if (!seg) return;
    if (dayFilter !== 'ALL' && dayFilter !== seg.day) {
      setDayFilter('ALL');
    }
    if (buildingFilter !== 'ALL' && buildingFilter !== seg.gedung) {
      setBuildingFilter('ALL');
    }
    window.setTimeout(() => {
      const targetPosKey = seg.pos === 0 ? 'BREAK' : String(seg.pos);
      const cell = document.querySelector(
        `[data-testid="slot-${seg.day}-${seg.room}-${targetPosKey}"]`,
      );
      if (cell && typeof cell.scrollIntoView === 'function') {
        cell.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'center',
        });
      }
    }, 50);
  }

  // Build occupancy map: day|room|(pos|'BREAK') -> { course, segment, isStart }
  const slotOccupancy = useMemo(() => {
    const map = new Map<
      string,
      { course: MataKuliah; segment: JadwalSegmen; isStart: boolean }
    >();
    for (const mk of readyCourses) {
      for (const seg of mk.segments) {
        const span = getSegmentVisualSpan(
          seg.day,
          seg.pos,
          seg.len,
          Boolean(seg.includeBreak),
          pengaturanWaktu,
        );
        span.occupiedSlots.forEach((slotRow, idx) => {
          const posKey = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
          map.set(`${seg.day}|${seg.room}|${posKey}`, {
            course: mk,
            segment: seg,
            isStart: idx === 0,
          });
        });
      }
    }
    return map;
  }, [pengaturanWaktu, readyCourses]);

  const tempOccupancy = useMemo(() => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const map = new Map<
      string,
      {
        startItems: MatrixOverlayItem[];
        maxSpanLen: number;
        coveredByStart: boolean;
      }
    >();
    const allOverlays: MatrixOverlayItem[] = [
      ...temporaryChanges
        .filter((tc) => !tc.targetDate || tc.targetDate >= todayIso)
        .map((tc): MatrixOverlayItem => ({
          kind: 'temp',
          data: tc,
        })),
      ...roomLoans
        .filter((loan) => !loan.bookingDate || loan.bookingDate >= todayIso)
        .map((loan): MatrixOverlayItem => ({
          kind: 'loan',
          data: loan,
        })),
    ];
    for (const item of allOverlays) {
      const { day, room, pos, len, includeBreak } = item.data;
      const span = getSegmentVisualSpan(
        day,
        pos,
        len,
        Boolean(includeBreak),
        pengaturanWaktu,
      );
      span.occupiedSlots.forEach((slotRow, idx) => {
        const posKey = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
        const key = `${day}|${room}|${posKey}`;
        const existing = map.get(key) ?? {
          startItems: [],
          maxSpanLen: 1,
          coveredByStart: false,
        };
        if (idx === 0) {
          existing.startItems.push(item);
          existing.maxSpanLen = Math.max(
            existing.maxSpanLen,
            span.occupiedSlots.length,
          );
        } else {
          existing.coveredByStart = true;
        }
        map.set(key, existing);
      });
    }
    return map;
  }, [pengaturanWaktu, roomLoans, temporaryChanges]);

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

  function evaluateSlotTarget(
    sourceCourseId: number,
    day: DayName,
    roomId: number,
    pos: number,
  ) {
    const sourceCourse = readyCourses.find((c) => c.id === sourceCourseId);
    if (!sourceCourse) {
      return {
        mode: 'invalid' as const,
        reason: 'Mata kuliah tidak ditemukan.',
      };
    }

    const occKey = `${day}|${roomId}|${pos === 0 ? 'BREAK' : pos}`;
    const existing = slotOccupancy.get(occKey);
    if (existing && existing.course.id !== sourceCourseId) {
      // Evaluating a SWAP
      if (sourceCourse.isSplit || existing.course.isSplit) {
        return {
          mode: 'invalid' as const,
          reason:
            'Swap dengan mata kuliah terpecah (di jam istirahat) tidak diizinkan.',
        };
      }
      const sourceSeg = sourceCourse.segments[0];
      if (!sourceSeg) {
        return {
          mode: 'invalid' as const,
          reason: `Slot ${day} ${pos === 0 ? 'Jam Istirahat' : `Pos ${pos}`} di ${rooms.find((r) => r.id === roomId)?.kode ?? roomId} sudah terisi oleh MK ${existing.course.kode}.`,
        };
      }
      if (
        existing.segment.includeBreak ||
        existing.segment.pos === 0 ||
        sourceSeg.includeBreak ||
        sourceSeg.pos === 0
      ) {
        return {
          mode: 'invalid' as const,
          reason:
            'Swap langsung pada mata kuliah yang menabrak jam istirahat tidak diizinkan. Pindahkan salah satu kartu terlebih dahulu.',
        };
      }
      const checkA = validatePlacement(
        sourceCourse.id,
        [
          {
            day,
            room: roomId,
            pos: existing.segment.pos,
            len: Math.max(1, sourceCourse.sks),
          },
        ],
        existing.course.id,
      );
      if (!checkA.valid) {
        return { mode: 'invalid' as const, reason: checkA.reason };
      }
      const checkB = validatePlacement(
        existing.course.id,
        [
          {
            day: sourceSeg.day,
            room: sourceSeg.room,
            pos: sourceSeg.pos,
            len: Math.max(1, existing.course.sks),
          },
        ],
        sourceCourse.id,
      );
      if (!checkB.valid) {
        return { mode: 'invalid' as const, reason: checkB.reason };
      }
      return {
        mode: 'valid' as const,
        reason: null,
        swapTargetId: existing.course.id,
      };
    }

    // Evaluating normal drop into empty slot (or moving split course back into single/new slot)
    const len = Math.max(1, sourceCourse.sks);
    const check = validatePlacement(sourceCourse.id, [
      { day, room: roomId, pos, len },
    ]);
    if (check.valid) {
      return { mode: 'valid' as const, reason: null };
    }
    if (check.requiresSplitConfirm && check.crashProposal) {
      return {
        mode: 'split' as const,
        reason: check.reason,
        splitProposal: check.splitProposal ?? [],
        splitValid: Boolean(check.splitValid),
        splitReason: check.splitReason ?? null,
        crashProposal: check.crashProposal,
        crashValid: Boolean(check.crashValid),
        crashReason: check.crashReason ?? null,
        splitMessage: check.splitMessage ?? check.reason ?? '',
      };
    }
    return { mode: 'invalid' as const, reason: check.reason };
  }

  function getTargetPosFromDragEvent(
    e: DragEvent<HTMLTableCellElement>,
    basePos: number,
    occ:
      | { course: MataKuliah; segment: JadwalSegmen; isStart: boolean }
      | undefined,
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
    occ?: { course: MataKuliah; segment: JadwalSegmen; isStart: boolean },
  ) {
    e.preventDefault();
    const activeId =
      draggedCourseId ?? Number(e.dataTransfer.getData('text/plain'));
    if (!activeId) return;

    const pos = getTargetPosFromDragEvent(e, basePos, occ);
    const slotKey = `${day}|${roomId}|${pos === 0 ? 'BREAK' : pos}`;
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
    occ?: { course: MataKuliah; segment: JadwalSegmen; isStart: boolean },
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

  function applyMoveToSlot(
    courseId: number,
    day: DayName,
    roomId: number,
    pos: number,
  ) {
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
  }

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

  function renderMatrixCourseCard(occ: {
    course: MataKuliah;
    segment: JadwalSegmen;
    isStart: boolean;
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

  function renderTempMoveCards(items: MatrixOverlayItem[]) {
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
              <span className="ds-temp-move-card__badge-text">
                {shortBadge}
              </span>
            </div>
            <div className="ds-course-card__header">
              {loan.organizationName}
            </div>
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
          <div
            className={`ds-temp-move-card__badge ${badgeVariantClass}`.trim()}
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

  function openCourseDetailModal(mk: MataKuliah) {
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
  }

  function handleExportXlsx() {
    const bytes = buildFullMatrixXlsx(
      matrixRooms,
      readyCourses,
      pengaturanWaktu,
    );
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerBlobDownload(blob, 'Matriks_Jadwal_Perkuliahan_2023_2024.xlsx');
  }

  function handleExportCsv() {
    const csv = buildFullMatrixCsv(matrixRooms, readyCourses, pengaturanWaktu);
    triggerBlobDownload(
      csv,
      'Matriks_Jadwal_Perkuliahan_2023_2024.csv',
      'text/csv;charset=utf-8;',
    );
  }

  function handleExportOfflineHtml() {
    const html = buildOfflineHtmlDocument(
      matrixRooms,
      readyCourses,
      dosenList,
      pengaturanWaktu,
    );
    triggerBlobDownload(
      html,
      'Jadwal_Perkuliahan_2023_2024_Offline.html',
      'text/html;charset=utf-8;',
    );
  }

  const placementHints = useMemo(() => {
    if (
      !detailCourse ||
      detailCourse.segments.length > 0 ||
      detailCourse.sks <= 0
    ) {
      return [];
    }

    const len = detailCourse.sks;
    type HintItem = {
      kind: 'direct' | 'relocate' | 'replace';
      day: DayName;
      roomId: number;
      roomKode: string;
      roomLabel: string;
      pos: number;
      timeLabel: string;
      displacedIds: number[];
      displacedSummary: string | null;
      relocateTarget?: {
        courseId: number;
        day: DayName;
        roomId: number;
        roomKode: string;
        pos: number;
        len: number;
        timeLabel: string;
      };
    };

    const directHints: HintItem[] = [];
    const relocateHints: HintItem[] = [];
    const replaceHints: HintItem[] = [];

    // Online courses get direct KBK Malam Online slot suggestions (19:00-21:30)
    if (detailCourse.kebutuhanRuang === 'Online') {
      for (const day of ALL_DAYS) {
        if (directHints.length >= 5) break;
        for (let pos = KBK_POS_START; pos <= KBK_POS_END; pos++) {
          if (directHints.length >= 5) break;
          if (pos + len - 1 > KBK_POS_END) continue;
          const timeLabel = getSegmentTimeRange(
            day,
            pos,
            len,
            pengaturanWaktu,
          ).label;
          for (const room of KBK_ONLINE_ROOMS) {
            if (directHints.length >= 5) break;
            const check = validatePlacement(detailCourse.id, [
              { day, room: room.id, pos, len },
            ]);
            if (check.valid) {
              directHints.push({
                kind: 'direct',
                day,
                roomId: room.id,
                roomKode: room.kode,
                roomLabel: room.label,
                pos,
                timeLabel,
                displacedIds: [],
                displacedSummary: null,
              });
            }
          }
        }
      }
      return directHints;
    }

    const findFreeSlotForDisplaced = (
      displaced: MataKuliah,
      blockedDay: DayName,
      blockedRoom: number,
      blockedPos: number,
      blockedLen: number,
    ) => {
      const dLen = Math.max(1, displaced.sks);
      const blockedEnd = blockedPos + blockedLen - 1;
      for (const rDay of ALL_DAYS) {
        const rMorningMax = getMorningMaxPos(rDay, pengaturanWaktu);
        const rTotalPos = getTotalPosForDay(rDay);
        for (let rPos = 1; rPos <= rTotalPos; rPos++) {
          const rEnd = rPos + dLen - 1;
          if (rPos <= rMorningMax && rEnd > rMorningMax) continue;
          if (rEnd > rTotalPos) continue;

          for (const rRoom of rooms) {
            if (
              rDay === blockedDay &&
              rRoom.id === blockedRoom &&
              Math.max(rPos, blockedPos) <= Math.min(rEnd, blockedEnd)
            ) {
              continue;
            }
            let roomFull = false;
            for (let p = rPos; p <= rEnd; p++) {
              if (slotOccupancy.has(`${rDay}|${rRoom.id}|${p}`)) {
                roomFull = true;
                break;
              }
            }
            if (roomFull) continue;

            if (
              rDay === blockedDay &&
              Math.max(rPos, blockedPos) <= Math.min(rEnd, blockedEnd)
            ) {
              const sharesCohort = displaced.cohort === detailCourse.cohort;
              const myCodes = getEffectiveDosenCodes(detailCourse);
              const dispCodes = getEffectiveDosenCodes(displaced);
              const sharesLecturer = myCodes.some((c) => dispCodes.includes(c));
              if (sharesCohort || sharesLecturer) continue;
            }

            const rCheck = validatePlacement(
              displaced.id,
              [{ day: rDay, room: rRoom.id, pos: rPos, len: dLen }],
              detailCourse.id,
            );
            if (!rCheck.valid) continue;

            return {
              courseId: displaced.id,
              day: rDay,
              roomId: rRoom.id,
              roomKode: rRoom.kode,
              pos: rPos,
              len: dLen,
              timeLabel: getSegmentTimeRange(rDay, rPos, dLen, pengaturanWaktu)
                .label,
            };
          }
        }
      }
      return undefined;
    };

    for (const day of ALL_DAYS) {
      if (directHints.length >= 5) break;
      const dayMorningMax = getMorningMaxPos(day, pengaturanWaktu);
      const dayTotalPos = getTotalPosForDay(day);
      for (let pos = 1; pos <= dayTotalPos; pos++) {
        if (directHints.length >= 5) break;
        const endPos = pos + len - 1;
        if (pos <= dayMorningMax && endPos > dayMorningMax) continue;
        if (endPos > dayTotalPos) continue;

        const timeLabel = getSegmentTimeRange(
          day,
          pos,
          len,
          pengaturanWaktu,
        ).label;

        for (const room of rooms) {
          if (directHints.length >= 5) break;

          const blockerMap = new Map<number, MataKuliah>();
          for (let p = pos; p <= endPos; p++) {
            const occ = slotOccupancy.get(`${day}|${room.id}|${p}`);
            if (occ && occ.course.id !== detailCourse.id) {
              blockerMap.set(occ.course.id, occ.course);
            }
          }

          if (blockerMap.size === 0) {
            const directCheck = validatePlacement(detailCourse.id, [
              { day, room: room.id, pos, len },
            ]);
            if (directCheck.valid) {
              directHints.push({
                kind: 'direct',
                day,
                roomId: room.id,
                roomKode: room.kode,
                roomLabel: room.label,
                pos,
                timeLabel,
                displacedIds: [],
                displacedSummary: null,
              });
            } else if (
              directCheck.reason &&
              (directCheck.reason.includes('Bentrok dosen') ||
                directCheck.reason.includes('Bentrok kelompok mahasiswa') ||
                directCheck.reason.includes('ketersediaan'))
            ) {
              // Slot has no room blocker yet failed on lecturer/cohort availability at this (day, pos):
              // no need to check other rooms for the same (day, pos).
              break;
            }
            continue;
          }

          if (
            blockerMap.size === 1 &&
            (relocateHints.length < 4 || replaceHints.length < 2)
          ) {
            const targetDisplace = Array.from(blockerMap.values())[0]!;
            const replaceCheck = validatePlacement(
              detailCourse.id,
              [{ day, room: room.id, pos, len }],
              [targetDisplace.id],
            );
            if (replaceCheck.valid) {
              const freeForDisplaced = findFreeSlotForDisplaced(
                targetDisplace,
                day,
                room.id,
                pos,
                len,
              );
              if (freeForDisplaced && relocateHints.length < 4) {
                relocateHints.push({
                  kind: 'relocate',
                  day,
                  roomId: room.id,
                  roomKode: room.kode,
                  roomLabel: room.label,
                  pos,
                  timeLabel,
                  displacedIds: [targetDisplace.id],
                  displacedSummary: `${targetDisplace.kode} (${formatSemesterKelas(targetDisplace.semester, targetDisplace.kelas)})`,
                  relocateTarget: freeForDisplaced,
                });
              } else if (!freeForDisplaced && replaceHints.length < 2) {
                replaceHints.push({
                  kind: 'replace',
                  day,
                  roomId: room.id,
                  roomKode: room.kode,
                  roomLabel: room.label,
                  pos,
                  timeLabel,
                  displacedIds: [targetDisplace.id],
                  displacedSummary: `${targetDisplace.kode} (${formatSemesterKelas(targetDisplace.semester, targetDisplace.kelas)})`,
                });
              }
            }
          }
        }
      }
    }

    return [...directHints, ...relocateHints, ...replaceHints].slice(0, 5);
  }, [detailCourse, pengaturanWaktu, rooms, slotOccupancy, validatePlacement]);

  return (
    <div className="mx-page">
      <header className="mx-card mx-header-card">
        <div className="mx-header-card__top">
          <div className="mx-header-card__info">
            <span className="mx-eyebrow-pill">
              Penjadwalan • 6.5, 6.6 &amp; 6.9
            </span>
            <h4 className="mx-header-card__title">
              Matriks Mind Mapping (48 Ruangan)
            </h4>
            <p className="mx-header-card__desc">
              Drag &amp; drop ke slot kosong, swap antar kartu, parkir, undo
              (Ctrl+Z), pemecahan di jam istirahat, dan ekspor offline.
            </p>
          </div>

          <div className="mx-header-card__primary-actions">
            <button
              type="button"
              className="mx-btn mx-btn--outline"
              onClick={undoLastScheduleAction}
              disabled={!canUndo}
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              <span>Undo (Ctrl+Z)</span>
            </button>

            <button
              type="button"
              className="mx-chip-btn mx-chip-btn--kbk"
              onClick={() =>
                document
                  .getElementById('kbk-malam-section')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            >
              <Moon size={14} strokeWidth={2} aria-hidden="true" />
              <span>KBK Malam ({kbkScheduledCount})</span>
            </button>

            {/* FR-E1..FR-E3: Dropdown Ekspor Ringkas */}
            <div className="mx-export-dropdown" ref={exportMenuRef}>
              <button
                type="button"
                className={`mx-btn mx-btn--outline ${
                  exportMenuOpen ? 'mx-btn--active' : ''
                }`}
                aria-haspopup="menu"
                aria-expanded={exportMenuOpen}
                onClick={() => setExportMenuOpen((prev) => !prev)}
              >
                <Download size={14} strokeWidth={2} aria-hidden="true" />
                <span>Ekspor</span>
                <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
              </button>

              {exportMenuOpen && (
                <div
                  className="mx-export-menu"
                  role="menu"
                  aria-label="Pilihan format ekspor matriks"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="mx-export-menu__item"
                    onClick={() => {
                      handleExportXlsx();
                      setExportMenuOpen(false);
                    }}
                  >
                    <FileSpreadsheet
                      size={15}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Excel (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="mx-export-menu__item"
                    onClick={() => {
                      handleExportCsv();
                      setExportMenuOpen(false);
                    }}
                  >
                    <Download size={15} strokeWidth={2} aria-hidden="true" />
                    <span>CSV (.csv)</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="mx-export-menu__item"
                    onClick={() => {
                      exportMatrixImage(
                        'png',
                        visibleRooms,
                        visibleDays,
                        readyCourses,
                        pengaturanWaktu,
                      );
                      setExportMenuOpen(false);
                    }}
                  >
                    <Download size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Gambar PNG HD</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="mx-export-menu__item"
                    onClick={() => {
                      exportMatrixImage(
                        'jpeg',
                        visibleRooms,
                        visibleDays,
                        readyCourses,
                        pengaturanWaktu,
                      );
                      setExportMenuOpen(false);
                    }}
                  >
                    <Download size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Gambar JPG HD</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="mx-export-menu__item"
                    onClick={() => {
                      handleExportOfflineHtml();
                      setExportMenuOpen(false);
                    }}
                  >
                    <FileCode2 size={15} strokeWidth={2} aria-hidden="true" />
                    <span>HTML Offline</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="mx-btn mx-btn--primary"
              onClick={() => {
                const audit = generateSchedule();
                toast.success('Generate Jadwal Selesai', {
                  description: `${audit.scheduled_count} MK terjadwal otomatis di Ruang 1–22, ${audit.parked_count} MK diparkir, ${audit.conflicts_count} bentrok.`,
                });
              }}
              disabled={readyCourses.length === 0}
            >
              <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
              <span>Generate Jadwal Otomatis</span>
            </button>
          </div>
        </div>

        {/* FR-E1..FR-E3: Bar Ekspor & Akses KBK */}
        <div className="mx-header-card__toolbar">
          <div className="mx-export-group">
            <span className="mx-export-group__label">
              <Download size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>Ekspor:</span>
            </span>

            <button
              type="button"
              className="mx-chip-btn mx-chip-btn--soft"
              onClick={handleExportXlsx}
            >
              <FileSpreadsheet size={14} strokeWidth={2} aria-hidden="true" />
              <span>Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              className="mx-chip-btn"
              onClick={handleExportCsv}
            >
              <span>CSV</span>
            </button>

            <button
              type="button"
              className="mx-chip-btn"
              onClick={() =>
                exportMatrixImage(
                  'png',
                  visibleRooms,
                  visibleDays,
                  readyCourses,
                  pengaturanWaktu,
                )
              }
            >
              <span>PNG HD</span>
            </button>

            <button
              type="button"
              className="mx-chip-btn"
              onClick={() =>
                exportMatrixImage(
                  'jpeg',
                  visibleRooms,
                  visibleDays,
                  readyCourses,
                  pengaturanWaktu,
                )
              }
            >
              <span>JPG HD</span>
            </button>

            <button
              type="button"
              className="mx-chip-btn"
              onClick={handleExportOfflineHtml}
            >
              <FileCode2 size={14} strokeWidth={2} aria-hidden="true" />
              <span>HTML Offline</span>
            </button>
          </div>

          <button
            type="button"
            className="mx-chip-btn mx-chip-btn--kbk"
            onClick={() =>
              document
                .getElementById('kbk-malam-section')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
          >
            <Moon size={14} strokeWidth={2} aria-hidden="true" />
            <span>KBK Malam Online ({kbkScheduledCount})</span>
          </button>
        </div>
      </header>

      {/* FR-X4: Panel Parkir di Atas Matriks */}
      <Card
        onDragOver={(e) => {
          e.preventDefault();
          if (floatingAlert) {
            setFloatingAlert(null);
          }
        }}
        onDrop={handleDropToPark}
        style={{
          border: '2px dashed var(--color-border-strong)',
          backgroundColor: 'var(--color-surface)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '0.75rem',
          }}
        >
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <Badge tone="accent">
              {parkedCourses.length} / {readyCourses.length} Diparkir
            </Badge>
            <strong>Panel Parkir Mata Kuliah</strong>
            <span
              style={{
                fontSize: 'var(--text-body-sm-size)',
                color: 'var(--color-ink-muted)',
              }}
            >
              (Seret kartu dari sini ke matriks, atau jatuhkan kartu ke area ini
              untuk memarkir)
            </span>
          </div>

          <div style={{ minWidth: '240px' }}>
            <Input
              aria-label="Cari mata kuliah di panel parkir"
              placeholder="Cari MK di panel parkir..."
              value={parkSearch}
              onChange={(e) => setParkSearch(e.target.value)}
            />
          </div>
        </div>

        {filteredParked.length === 0 ? (
          <div
            style={{
              padding: '0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px dashed var(--color-border-strong)',
              textAlign: 'center',
              color: 'var(--color-ink-muted)',
              fontSize: 'var(--text-body-sm-size)',
            }}
          >
            Tidak ada mata kuliah di panel parkir. Jatuhkan kartu ke sini untuk
            memarkir sementara.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: '0.6rem',
              maxHeight: '170px',
              overflowY: 'auto',
            }}
          >
            {filteredParked.map((mk) => (
              <div
                key={mk.id}
                draggable
                onDragStart={(e) => handleDragStart(e, mk.id)}
                onDragEnd={handleDragEnd}
                onClick={() => openCourseDetailModal(mk)}
                className={`ds-course-card ${getProdiCardClass(mk.prodi)} ${
                  highlightedCourseId === mk.id
                    ? 'ds-course-card--highlight'
                    : ''
                }`}
              >
                <div className="ds-course-card__header">
                  {mk.kode} • {formatSemesterKelas(mk.semester, mk.kelas)} (
                  {mk.sks} SKS)
                </div>
                <div className="ds-course-card__title">{mk.nama}</div>
                <div className="ds-course-card__lecturer">
                  {mk.dosen1?.nama ??
                    mk.dosen1?.display ??
                    mk.kodeDosen1 ??
                    '-'}
                  {mk.dosen2 ? ` / ${mk.dosen2.nama || mk.dosen2.display}` : ''}
                  {mk.kodeDosen2 &&
                  mk.activeDosenMode &&
                  mk.activeDosenMode !== 'both'
                    ? ` • Jadwal: ${
                        mk.activeDosenMode === 'dosen1'
                          ? mk.kodeDosen1
                          : mk.kodeDosen2
                      }`
                    : ''}
                </div>
                {mk.parkedReason && (
                  <div
                    style={{
                      fontSize: '0.68rem',
                      color: 'var(--color-warning)',
                      fontWeight: 600,
                    }}
                  >
                    {mk.parkedReason}
                  </div>
                )}
                {mk.sks > 0 && (
                  <div
                    style={{
                      fontSize: '0.66rem',
                      color: 'var(--color-primary)',
                      fontWeight: 700,
                      marginTop: '2px',
                    }}
                  >
                    {mk.kebutuhanRuang === 'Online'
                      ? 'Seret ke tabel KBK Malam Online atau klik →'
                      : 'Klik untuk lihat saran slot →'}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* FR-X2 & FR-X7: Filter Hari, Gedung, Legenda Prodi, dan Toggle Validasi Ketat */}
      <Card style={{ padding: '1rem 1.25rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            <Button
              size="sm"
              variant={dayFilter === 'ALL' ? 'primary' : 'outline'}
              onClick={() => setDayFilter('ALL')}
            >
              Semua Hari
            </Button>
            {ALL_DAYS.map((day) => (
              <Button
                key={day}
                size="sm"
                variant={dayFilter === day ? 'primary' : 'outline'}
                onClick={() => setDayFilter(day)}
              >
                {day}
              </Button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {(
              [
                ['ALL', 'Semua 48'],
                ['Gedung B', 'Gedung B (1–18)'],
                ['Gedung E', 'Gedung E (19–22)'],
                ['Smart Class & Lab', 'Smart Class & Lab (23–37)'],
                ['Ruang Peminjaman', 'Ruang Peminjaman (38–48)'],
              ] as const
            ).map(([val, label]) => (
              <Button
                key={val}
                size="sm"
                variant={buildingFilter === val ? 'primary' : 'outline'}
                onClick={() => setBuildingFilter(val)}
              >
                {label}
              </Button>
            ))}
          </div>

          <button
            type="button"
            className={`mx-filter-options-toggle ${
              showFilterOptions ? 'mx-filter-options-toggle--open' : ''
            }`}
            aria-expanded={showFilterOptions}
            onClick={() => setShowFilterOptions((prev) => !prev)}
          >
            <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
            <span>Opsi Validasi</span>
            {(strictConflictValidation || dedicatedLabRouting) && (
              <span className="int-toggle-dot" aria-hidden="true" />
            )}
          </button>
        </div>

        {showFilterOptions && (
          <div className="mx-filter-options-panel">
            <label className="mx-filter-option-item">
              <input
                type="checkbox"
                checked={strictConflictValidation}
                onChange={(e) => setStrictConflictValidation(e.target.checked)}
              />
              <span>Validasi Konflik Ketat (Dosen &amp; Semester+Kelas)</span>
            </label>

            <label className="mx-filter-option-item">
              <input
                type="checkbox"
                checked={dedicatedLabRouting}
                onChange={(e) => setDedicatedLabRouting(e.target.checked)}
              />
              <span>
                Generate Lab Khusus (RPL → LABKOM RPL, TEKKOM → LAB ROBOTIKA)
              </span>
            </label>
          </div>
        )}

        {/* Filter Prodi */}
        <div className="mx-prodi-filter-row">
          <div
            className="mx-prodi-tabs"
            role="group"
            aria-label="Filter Program Studi di Matriks"
          >
            {['ALL', 'PGSD', 'PGPAUD', 'TEKKOM', 'RPL', 'PMM', 'MKDU'].map(
              (p) => (
                <button
                  key={p}
                  type="button"
                  className={`mx-prodi-tab ${
                    prodiFilter === p ? 'mx-prodi-tab--active' : ''
                  }`}
                  onClick={() => setProdiFilter(p)}
                >
                  {p === 'ALL' ? 'Semua Prodi' : p}
                </button>
              ),
            )}
          </div>

          {prodiFilter !== 'ALL' && (
            <span className="mx-prodi-count-pill">
              {prodiScheduledCount} MK {prodiFilter} terjadwal
            </span>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.6rem',
            marginTop: '0.75rem',
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--color-border)',
          }}
        >
          <div style={{ flex: '1 1 280px', maxWidth: '420px' }}>
            <Input
              aria-label="Cari di Matriks Mind Mapping"
              placeholder="Cari MK, kode, dosen, kelas, atau ruang di matriks..."
              value={matrixSearch}
              onChange={(e) => {
                setMatrixSearch(e.target.value);
                setMatchCursor(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  jumpToMatrixMatch(matchCursor + 1);
                }
              }}
            />
          </div>
          {normalizedMatrixQuery && (
            <>
              <Badge
                tone={matrixMatchedCourses.length > 0 ? 'primary' : 'danger'}
              >
                {matrixMatchedCourses.length} MK ditemukan
              </Badge>
              {matrixMatchedCourses.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => jumpToMatrixMatch(matchCursor + 1)}
                >
                  Lompat ke Hasil (
                  {(matchCursor % matrixMatchedCourses.length) + 1}/
                  {matrixMatchedCourses.length})
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setMatrixSearch('');
                  setMatchCursor(0);
                }}
              >
                Reset Pencarian
              </Button>
            </>
          )}
        </div>
      </Card>

      {/* FR-X1..FR-X5: Tabel Matriks 37 Ruangan dengan 3 Header Sticky & 3 Kolom Kiri Sticky */}
      <div className="ds-matrix-scroll">
        <table className="ds-matrix-table">
          <thead>
            <tr>
              <th
                rowSpan={3}
                className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-1 ds-matrix-corner"
              >
                HARI
              </th>
              <th
                rowSpan={3}
                className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-2 ds-matrix-corner"
              >
                JAM
              </th>
              <th
                rowSpan={3}
                className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-3 ds-matrix-corner"
              >
                Pos
              </th>
              {visibleRooms.map((r) => (
                <th key={`lbl-${r.id}`} className="ds-matrix-sticky-top-1">
                  {r.label}
                </th>
              ))}
            </tr>
            <tr>
              {visibleRooms.map((r) => (
                <th key={`kode-${r.id}`} className="ds-matrix-sticky-top-2">
                  <strong>{r.kode}</strong>
                </th>
              ))}
            </tr>
            <tr>
              {visibleRooms.map((r) => (
                <th key={`urut-${r.id}`} className="ds-matrix-sticky-top-3">
                  {r.urutan}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleDays.flatMap((day, dIdx) => {
              const slots = buildDayTimeSlots(day, pengaturanWaktu);
              const isAltDay = dIdx % 2 === 1;
              return [
                <tr key={`${day}-banner`} className="ds-matrix-day-banner">
                  <td
                    colSpan={3}
                    className="ds-matrix-sticky-col-1 ds-matrix-day-banner__sticky"
                  >
                    <Calendar
                      size={14}
                      strokeWidth={2}
                      style={{ verticalAlign: '-2px', marginRight: '6px' }}
                      aria-hidden="true"
                    />
                    HARI {day}
                  </td>
                  <td colSpan={visibleRooms.length}>
                    <strong>HARI {day}</strong> • Pos 1–
                    {getTotalPosForDay(day)} ({slots[0]?.startTime ?? '07:00'} –{' '}
                    {slots[slots.length - 1]?.endTime ?? '18:00'})
                  </td>
                </tr>,
                ...slots.map((slot, sIdx) => {
                  const getHoverClass = (
                    slotKey: string,
                    occ:
                      | {
                          course: MataKuliah;
                          segment: JadwalSegmen;
                          isStart: boolean;
                        }
                      | undefined,
                  ) => {
                    const isHovered = occ
                      ? getSegmentVisualSpan(
                          occ.segment.day,
                          occ.segment.pos,
                          occ.segment.len,
                          Boolean(occ.segment.includeBreak),
                          pengaturanWaktu,
                        )
                          .occupiedSlots.map(
                            (sr) =>
                              `${day}|${occ.segment.room}|${sr.isBreak ? 'BREAK' : sr.pos}`,
                          )
                          .includes(hoveredSlotKey ?? '')
                      : hoveredSlotKey === slotKey;
                    if (!isHovered) return '';
                    if (hoveredState === 'valid')
                      return 'ds-matrix-slot--valid';
                    if (hoveredState === 'invalid') {
                      return 'ds-matrix-slot--invalid';
                    }
                    if (hoveredState === 'split')
                      return 'ds-matrix-slot--split';
                    return '';
                  };

                  if (slot.isBreak) {
                    return (
                      <tr key={`${day}-break`} className="ds-matrix-break-row">
                        <td className="ds-matrix-sticky-col-1">
                          <span className="ds-matrix-day-pill">{day}</span>
                        </td>
                        <td className="ds-matrix-sticky-col-2">{slot.label}</td>
                        <td className="ds-matrix-sticky-col-3">-</td>
                        {visibleRooms.map((room) => {
                          const slotKey = `${day}|${room.id}|BREAK`;
                          const occ = slotOccupancy.get(slotKey);
                          const tempOcc = tempOccupancy.get(slotKey);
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
                          const hasTempStart =
                            (tempOcc?.startItems.length ?? 0) > 0;
                          const cellRowSpan = occ
                            ? occ.segment.len
                            : hasTempStart
                              ? tempOcc?.maxSpanLen
                              : undefined;
                          const hoverClass = getHoverClass(slotKey, occ);
                          return (
                            <td
                              key={slotKey}
                              rowSpan={cellRowSpan}
                              data-testid={`slot-${day}-${room.id}-BREAK`}
                              className={`ds-matrix-slot ds-matrix-break-cell ${hoverClass}`.trim()}
                              onDragOver={(e) =>
                                handleSlotDragOver(e, day, room.id, 0, occ)
                              }
                              onDrop={(e) =>
                                handleSlotDrop(e, day, room.id, 0, occ)
                              }
                            >
                              {occ ? renderMatrixCourseCard(occ) : null}
                              {hasTempStart && tempOcc
                                ? renderTempMoveCards(tempOcc.startItems)
                                : null}
                              {!occ && !hasTempStart ? (
                                <span className="ds-matrix-break-label">
                                  ISTIRAHAT
                                </span>
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  }

                  const pos = slot.pos ?? 1;
                  return (
                    <tr
                      key={`${day}-pos-${pos}`}
                      className={
                        isAltDay
                          ? 'ds-matrix-day-row--alt'
                          : 'ds-matrix-day-row'
                      }
                    >
                      <td
                        className={`ds-matrix-sticky-col-1 ${
                          sIdx === 0 ? 'ds-matrix-sticky-col-1--start' : ''
                        }`.trim()}
                      >
                        <span
                          className={`ds-matrix-day-pill ${
                            sIdx === 0
                              ? 'ds-matrix-day-pill--primary'
                              : 'ds-matrix-day-pill--sub'
                          }`}
                        >
                          {day}
                        </span>
                      </td>
                      <td className="ds-matrix-sticky-col-2">{slot.label}</td>
                      <td className="ds-matrix-sticky-col-3">{pos}</td>
                      {visibleRooms.map((room) => {
                        const slotKey = `${day}|${room.id}|${pos}`;
                        const occ = slotOccupancy.get(slotKey);
                        const tempOcc = tempOccupancy.get(slotKey);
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
                        const hasTempStart =
                          (tempOcc?.startItems.length ?? 0) > 0;
                        const cellRowSpan = occ
                          ? occ.segment.len
                          : hasTempStart
                            ? tempOcc?.maxSpanLen
                            : undefined;
                        const hoverClass = getHoverClass(slotKey, occ);

                        return (
                          <td
                            key={slotKey}
                            rowSpan={cellRowSpan}
                            data-testid={`slot-${day}-${room.id}-${pos}`}
                            className={`ds-matrix-slot ${hoverClass}`.trim()}
                            onDragOver={(e) =>
                              handleSlotDragOver(e, day, room.id, pos, occ)
                            }
                            onDrop={(e) =>
                              handleSlotDrop(e, day, room.id, pos, occ)
                            }
                          >
                            {occ ? renderMatrixCourseCard(occ) : null}
                            {hasTempStart && tempOcc
                              ? renderTempMoveCards(tempOcc.startItems)
                              : null}
                          </td>
                        );
                      })}
                    </tr>
                  );
                }),
              ];
            })}
          </tbody>
        </table>
      </div>

      {/* Tabel Khusus Jadwal KBK — Malam Hari Online (19:00 – 21:30) */}
      <section
        id="kbk-malam-section"
        aria-label="Tabel Khusus Jadwal KBK Malam Hari Online"
        className="ds-kbk-section"
      >
        <div className="ds-kbk-section__header">
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <Badge tone="accent">
                <Moon
                  size={12}
                  strokeWidth={2}
                  style={{ verticalAlign: '-2px', marginRight: '4px' }}
                  aria-hidden="true"
                />
                Jadwal Khusus KBK • Malam Hari Online
              </Badge>
              <Badge tone="primary">{kbkScheduledCount} MK Terjadwal</Badge>
            </div>
            <h5 style={{ margin: '0.35rem 0 0.15rem' }}>
              Pemetaan Jadwal KBK Malam Online (
              {kbkNightSlots[0]?.startTime ?? '19:00'} –{' '}
              {kbkNightSlots[kbkNightSlots.length - 1]?.endTime ?? '21:30'})
            </h5>
            <p
              style={{
                margin: 0,
                fontSize: 'var(--text-body-sm-size)',
                color: 'var(--color-ink-secondary)',
              }}
            >
              Seret mata kuliah Online maupun reguler dari Panel Parkir ke Ruang
              KBK Online 1–5 (3 Pos malam M1–M3, mengikuti durasi{' '}
              {pengaturanWaktu.durasiSks} menit/SKS).
            </p>
          </div>
        </div>

        <div className="ds-matrix-scroll ds-kbk-matrix-wrap">
          <table className="ds-matrix-table ds-matrix-table--kbk">
            <thead>
              <tr className="ds-matrix-sticky-top-1 ds-matrix-head-row--kbk">
                <th
                  rowSpan={3}
                  className="ds-matrix-sticky-col-1 ds-matrix-corner"
                >
                  HARI
                </th>
                <th
                  rowSpan={3}
                  className="ds-matrix-sticky-col-2 ds-matrix-corner"
                >
                  JAM MALAM
                </th>
                <th
                  rowSpan={3}
                  className="ds-matrix-sticky-col-3 ds-matrix-corner"
                >
                  Pos
                </th>
                {KBK_ONLINE_ROOMS.map((r) => (
                  <th key={`kbk-l-${r.id}`}>{r.label}</th>
                ))}
              </tr>
              <tr className="ds-matrix-sticky-top-2">
                {KBK_ONLINE_ROOMS.map((r) => (
                  <th key={`kbk-k-${r.id}`}>{r.kode}</th>
                ))}
              </tr>
              <tr className="ds-matrix-sticky-top-3">
                {KBK_ONLINE_ROOMS.map((r) => (
                  <th key={`kbk-u-${r.id}`}>Online #{r.urutan - 48}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleDays.map((day, dIdx) => {
                const isAltDay = dIdx % 2 === 1;
                return [
                  <tr
                    key={`kbk-${day}-banner`}
                    className="ds-matrix-day-banner ds-matrix-day-banner--kbk"
                  >
                    <td
                      colSpan={3}
                      className="ds-matrix-sticky-col-1 ds-matrix-day-banner__sticky"
                    >
                      <Moon
                        size={14}
                        strokeWidth={2}
                        style={{ verticalAlign: '-2px', marginRight: '6px' }}
                        aria-hidden="true"
                      />
                      {day} MALAM
                    </td>
                    <td colSpan={KBK_ONLINE_ROOMS.length}>
                      <strong>HARI {day} • KBK MALAM ONLINE</strong> • Pos M1–M3
                      ({kbkNightSlots[0]?.startTime ?? '19:00'} –{' '}
                      {kbkNightSlots[kbkNightSlots.length - 1]?.endTime ??
                        '21:30'}
                      )
                    </td>
                  </tr>,
                  ...kbkNightSlots.map((slot, sIdx) => {
                    const pos = slot.pos ?? KBK_POS_START;
                    const nightLabel = `M${pos - KBK_POS_START + 1}`;
                    return (
                      <tr
                        key={`kbk-${day}-pos-${pos}`}
                        className={
                          isAltDay
                            ? 'ds-matrix-day-row--alt'
                            : 'ds-matrix-day-row'
                        }
                      >
                        <td
                          className={`ds-matrix-sticky-col-1 ${
                            sIdx === 0 ? 'ds-matrix-sticky-col-1--start' : ''
                          }`.trim()}
                        >
                          <span
                            className={`ds-matrix-day-pill ${
                              sIdx === 0
                                ? 'ds-matrix-day-pill--primary'
                                : 'ds-matrix-day-pill--sub'
                            }`}
                          >
                            {day}
                          </span>
                        </td>
                        <td className="ds-matrix-sticky-col-2">{slot.label}</td>
                        <td className="ds-matrix-sticky-col-3">{nightLabel}</td>
                        {KBK_ONLINE_ROOMS.map((room) => {
                          const slotKey = `${day}|${room.id}|${pos}`;
                          const occ = slotOccupancy.get(slotKey);
                          if (occ && !occ.isStart) {
                            return null;
                          }
                          const isHovered = occ
                            ? getSegmentVisualSpan(
                                occ.segment.day,
                                occ.segment.pos,
                                occ.segment.len,
                                false,
                                pengaturanWaktu,
                              )
                                .occupiedSlots.map(
                                  (sr) =>
                                    `${day}|${occ.segment.room}|${sr.pos}`,
                                )
                                .includes(hoveredSlotKey ?? '')
                            : hoveredSlotKey === slotKey;
                          const hoverClass = !isHovered
                            ? ''
                            : hoveredState === 'valid'
                              ? 'ds-matrix-slot--valid'
                              : hoveredState === 'invalid'
                                ? 'ds-matrix-slot--invalid'
                                : hoveredState === 'split'
                                  ? 'ds-matrix-slot--split'
                                  : '';

                          return (
                            <td
                              key={slotKey}
                              rowSpan={occ ? occ.segment.len : undefined}
                              data-testid={`slot-${day}-${room.id}-${pos}`}
                              className={`ds-matrix-slot ${hoverClass}`.trim()}
                              onDragOver={(e) =>
                                handleSlotDragOver(e, day, room.id, pos, occ)
                              }
                              onDrop={(e) =>
                                handleSlotDrop(e, day, room.id, pos, occ)
                              }
                            >
                              {occ ? renderMatrixCourseCard(occ) : null}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  }),
                ];
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Floating Alert mengikuti posisi kursor saat dragging & saat penolakan */}
      {floatingAlert && (
        <div
          ref={floatingAlertRef}
          role="alert"
          data-testid="floating-rejection-alert"
          className={`ds-floating-alert ${
            draggedCourseId !== null ? 'ds-floating-alert--dragging' : ''
          }`.trim()}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '0.65rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.5rem',
              }}
            >
              <AlertCircle
                size={16}
                strokeWidth={2.2}
                style={{
                  color: 'var(--color-danger)',
                  flexShrink: 0,
                  marginTop: '2px',
                }}
                aria-hidden="true"
              />
              <div>
                <strong
                  style={{
                    color: 'var(--color-danger)',
                    fontSize: '0.84rem',
                    display: 'block',
                    lineHeight: 1.25,
                  }}
                >
                  Validasi Jadwal Ditolak
                </strong>
                <div
                  style={{
                    marginTop: '3px',
                    fontSize: '0.8rem',
                    lineHeight: 1.4,
                  }}
                >
                  {floatingAlert}
                </div>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              aria-label="Tutup peringatan"
              onClick={() => setFloatingAlert(null)}
            >
              <X size={15} strokeWidth={2.2} aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      {/* FR-S1..FR-S6: Dialog 2 Pilihan Penanganan Jam Istirahat */}
      <AlertDialog
        open={pendingSplit !== null}
        onOpenChange={(open) => {
          if (!open) setPendingSplit(null);
        }}
      >
        {pendingSplit ? (
          <AlertDialogContent className="max-w-xl">
            <AlertDialogHeader>
              <Badge tone="accent" className="w-fit">
                Konfirmasi Jam Istirahat (Tabrak vs Pecah)
              </Badge>
              <AlertDialogTitle>
                Pilih Penanganan Jam Istirahat
              </AlertDialogTitle>
              <AlertDialogDescription>
                {pendingSplit.message}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                marginBottom: '1rem',
              }}
            >
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                  fontSize: 'var(--text-body-sm-size)',
                  opacity: pendingSplit.splitValid ? 1 : 0.7,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
                  Opsi 1 — Dipecah / Lompat Setelah Istirahat
                </div>
                {pendingSplit.splitProposal.map((seg, idx) => (
                  <div key={`split-opt-${idx}`}>
                    •{' '}
                    {pendingSplit.splitProposal.length > 1
                      ? `Segmen (${idx + 1}/2)`
                      : 'Lompat'}
                    : {seg.day} •{' '}
                    {formatSegmentPosLabel(
                      seg.day,
                      seg.pos,
                      seg.len,
                      false,
                      pengaturanWaktu,
                    )}{' '}
                    (
                    {
                      getSegmentTimeRange(
                        seg.day,
                        seg.pos,
                        seg.len,
                        pengaturanWaktu,
                        false,
                      ).label
                    }
                    )
                  </div>
                ))}
                {!pendingSplit.splitValid && pendingSplit.splitReason && (
                  <div
                    style={{
                      marginTop: '0.35rem',
                      color: 'var(--color-danger)',
                      fontWeight: 600,
                    }}
                  >
                    Tidak tersedia: {pendingSplit.splitReason}
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: '#FFFBEB',
                  border: '1px solid #FCD34D',
                  fontSize: 'var(--text-body-sm-size)',
                  opacity: pendingSplit.crashValid ? 1 : 0.7,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
                  Opsi 2 — Ditabrak (Jam Istirahat = 1 SKS)
                </div>
                <div>
                  • {pendingSplit.crashProposal[0].day} •{' '}
                  {formatSegmentPosLabel(
                    pendingSplit.crashProposal[0].day,
                    pendingSplit.crashProposal[0].pos,
                    pendingSplit.crashProposal[0].len,
                    true,
                    pengaturanWaktu,
                  )}{' '}
                  (
                  {
                    getSegmentTimeRange(
                      pendingSplit.crashProposal[0].day,
                      pendingSplit.crashProposal[0].pos,
                      pendingSplit.crashProposal[0].len,
                      pengaturanWaktu,
                      true,
                    ).label
                  }
                  )
                </div>
                {!pendingSplit.crashValid && pendingSplit.crashReason && (
                  <div
                    style={{
                      marginTop: '0.35rem',
                      color: 'var(--color-danger)',
                      fontWeight: 600,
                    }}
                  >
                    Tidak tersedia: {pendingSplit.crashReason}
                  </div>
                )}
              </div>
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setPendingSplit(null)}>
                Batal
              </AlertDialogCancel>
              <Button
                variant="secondary"
                size="sm"
                disabled={!pendingSplit.crashValid}
                onClick={handleConfirmBreakCrash}
              >
                Tabrak istirahat (1 SKS)
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!pendingSplit.splitValid}
                onClick={handleConfirmBreakSplit}
              >
                {pendingSplit.splitProposal.length > 1
                  ? 'Ya, pecah'
                  : 'Lompat setelah istirahat'}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>

      {/* FR-X3: Modal Detail Kartu MK & Penempatan Slot */}
      <Dialog
        open={detailCourse !== null}
        onOpenChange={(open) => {
          if (!open) setDetailCourse(null);
        }}
      >
        {detailCourse ? (
          <DialogContent showCloseButton={false} className="mx-detail-modal">
            <div className="mx-detail-modal__top">
              <Badge tone="primary">
                {detailCourse.prodi} • Semester {detailCourse.semester} • Kelas{' '}
                {detailCourse.kelas}
              </Badge>
              <div className="mx-detail-modal__top-right">
                <Badge
                  tone={
                    detailCourse.isSplit
                      ? 'accent'
                      : detailCourse.segments.length > 0
                        ? 'success'
                        : 'secondary'
                  }
                >
                  {detailCourse.status}
                </Badge>
                <button
                  type="button"
                  className="mx-detail-modal__close"
                  aria-label="Tutup detail mata kuliah"
                  title="Tutup"
                  onClick={() => setDetailCourse(null)}
                >
                  <X size={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mx-detail-modal__heading">
              <DialogTitle className="mx-detail-modal__title">
                {detailCourse.kode} — {detailCourse.nama}
              </DialogTitle>
              <p className="mx-detail-modal__meta">
                Beban SKS: <strong>{detailCourse.sksDisplay} SKS</strong> •
                Kebutuhan Ruang: <strong>{detailCourse.kebutuhanRuang}</strong>
              </p>
            </div>

            <div className="mx-detail-modal__info">
              <div className="mx-detail-modal__dosen-list">
                <div>
                  <strong>Dosen 1:</strong>{' '}
                  {detailCourse.dosen1
                    ? `${detailCourse.dosen1.kode} — ${detailCourse.dosen1.nama} (${detailCourse.dosen1.status})`
                    : (detailCourse.kodeDosen1 ?? '-')}
                </div>
                {detailCourse.dosen2 && (
                  <div>
                    <strong>Dosen 2:</strong> {detailCourse.dosen2.kode} —{' '}
                    {detailCourse.dosen2.nama} ({detailCourse.dosen2.status})
                  </div>
                )}
              </div>

              {detailCourse.kodeDosen1 && detailCourse.kodeDosen2 && (
                <div className="mx-detail-modal__subsection">
                  <div className="mx-detail-modal__sublabel">
                    Jadwal Pengampu Aktif (Tim 2 Dosen):
                  </div>
                  <div className="mx-detail-modal__mode-group">
                    {(
                      [
                        { mode: 'both', label: 'Keduanya (Tim)' },
                        {
                          mode: 'dosen1',
                          label: `Dosen 1 (${detailCourse.kodeDosen1})`,
                        },
                        {
                          mode: 'dosen2',
                          label: `Dosen 2 (${detailCourse.kodeDosen2})`,
                        },
                      ] as Array<{ mode: ActiveDosenMode; label: string }>
                    ).map((opt) => {
                      const currentMode =
                        detailCourse.activeDosenMode ?? 'both';
                      return (
                        <Button
                          key={opt.mode}
                          size="sm"
                          variant={
                            currentMode === opt.mode ? 'primary' : 'outline'
                          }
                          onClick={() =>
                            setCourseActiveDosenMode(detailCourse.id, opt.mode)
                          }
                        >
                          {opt.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}

              {detailCourse.segments.length > 0 && (
                <div className="mx-detail-modal__subsection">
                  <div className="mx-detail-modal__sublabel">
                    Segmen Jadwal Aktif:
                  </div>
                  <div className="mx-detail-modal__segments">
                    {detailCourse.segments.map((seg) => (
                      <div key={seg.segmenKe}>
                        • {seg.badgeLabel ?? 'Segmen 1'}: {seg.day}, Ruang{' '}
                        {seg.roomKode} (#{seg.room}),{' '}
                        {formatSegmentPosLabel(
                          seg.day,
                          seg.pos,
                          seg.len,
                          Boolean(seg.includeBreak),
                          pengaturanWaktu,
                        )}{' '}
                        ({seg.timeDisplay})
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mx-detail-modal__move-section">
              <h6 className="mx-detail-modal__section-title">
                Pindahkan / Tempatkan ke Slot Matriks
              </h6>
              {detailCourse.segments.length === 0 && detailCourse.sks > 0 && (
                <div
                  style={{
                    marginBottom: '1rem',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                  }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      color: '#14532d',
                      marginBottom: '0.45rem',
                    }}
                  >
                    Saran &amp; Hint Slot yang Tersedia ({placementHints.length}
                    )
                  </div>
                  {placementHints.length === 0 ? (
                    <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                      Tidak ditemukan slot bebas bentrok di seluruh 48 ruangan
                      (Senin–Jumat). Kemungkinan jadwal dosen dan kelas
                      mahasiswa tidak memiliki irisan waktu kosong sebesar{' '}
                      {detailCourse.sks} Pos berurutan — coba pecah di jam
                      istirahat (Pos 6→7) atau cek ketersediaan hari dosen.
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.4rem',
                      }}
                    >
                      {placementHints.map((hint, idx) => (
                        <div
                          key={`${hint.day}-${hint.roomId}-${hint.pos}-${idx}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.5rem',
                            padding: '0.45rem 0.6rem',
                            borderRadius: '6px',
                            backgroundColor: '#ffffff',
                            border:
                              hint.kind === 'direct'
                                ? '1px solid #86efac'
                                : hint.kind === 'relocate'
                                  ? '1px solid #93c5fd'
                                  : '1px solid #fcd34d',
                            fontSize: '0.78rem',
                          }}
                        >
                          <div>
                            <strong>
                              {hint.day} • {hint.roomKode} (#{hint.roomId}) •{' '}
                              {formatSegmentPosLabel(
                                hint.day,
                                hint.pos,
                                detailCourse.sks,
                                false,
                                pengaturanWaktu,
                              )}
                            </strong>{' '}
                            <span style={{ color: '#475569' }}>
                              ({hint.timeLabel})
                            </span>
                            {hint.kind === 'relocate' && hint.relocateTarget ? (
                              <div
                                style={{
                                  fontSize: '0.72rem',
                                  color: '#1d4ed8',
                                  fontWeight: 600,
                                }}
                              >
                                Relokasi lanjutan: pindahkan{' '}
                                {hint.displacedSummary} →{' '}
                                {hint.relocateTarget.day} •{' '}
                                {hint.relocateTarget.roomKode} (#
                                {hint.relocateTarget.roomId}) • Pos{' '}
                                {hint.relocateTarget.pos}
                                {hint.relocateTarget.len > 1
                                  ? `–${hint.relocateTarget.pos + hint.relocateTarget.len - 1}`
                                  : ''}{' '}
                                ({hint.relocateTarget.timeLabel})
                              </div>
                            ) : hint.displacedSummary ? (
                              <div
                                style={{
                                  fontSize: '0.72rem',
                                  color: '#b45309',
                                  fontWeight: 600,
                                }}
                              >
                                Menggeser {hint.displacedSummary} ke Panel
                                Parkir (belum ada slot kosong langsung untuknya)
                              </div>
                            ) : (
                              <div
                                style={{
                                  fontSize: '0.72rem',
                                  color: '#15803d',
                                  fontWeight: 600,
                                }}
                              >
                                Slot kosong langsung bebas bentrok
                              </div>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant={
                              hint.kind === 'direct' || hint.kind === 'relocate'
                                ? 'primary'
                                : 'outline'
                            }
                            onClick={() => {
                              suppressNextUndoToastRef.current = true;
                              const res =
                                hint.kind === 'relocate' && hint.relocateTarget
                                  ? relocateAndPlace(
                                      detailCourse.id,
                                      [
                                        {
                                          day: hint.day,
                                          room: hint.roomId,
                                          pos: hint.pos,
                                          len: Math.max(1, detailCourse.sks),
                                        },
                                      ],
                                      hint.relocateTarget.courseId,
                                      [
                                        {
                                          day: hint.relocateTarget.day,
                                          room: hint.relocateTarget.roomId,
                                          pos: hint.relocateTarget.pos,
                                          len: hint.relocateTarget.len,
                                        },
                                      ],
                                    )
                                  : placeCourse(
                                      detailCourse.id,
                                      [
                                        {
                                          day: hint.day,
                                          room: hint.roomId,
                                          pos: hint.pos,
                                          len: Math.max(1, detailCourse.sks),
                                        },
                                      ],
                                      false,
                                      hint.displacedIds,
                                    );
                              if (res.valid) {
                                setDetailCourse(null);
                                setFloatingAlert(null);
                                toast.success(
                                  hint.kind === 'relocate' &&
                                    hint.relocateTarget
                                    ? 'Relokasi Berhasil'
                                    : 'Slot Berhasil Ditempatkan',
                                  {
                                    description:
                                      hint.kind === 'relocate' &&
                                      hint.relocateTarget
                                        ? `${detailCourse.kode} masuk ke ${hint.day} ${hint.roomKode} Pos ${hint.pos}, dan ${hint.displacedSummary} pindah ke ${hint.relocateTarget.day} ${hint.relocateTarget.roomKode} Pos ${hint.relocateTarget.pos}.`
                                        : `MK ${detailCourse.kode} ditempatkan di ${hint.day} ${hint.roomKode} Pos ${hint.pos}.`,
                                  },
                                );
                              } else {
                                suppressNextUndoToastRef.current = false;
                                setFloatingAlert(
                                  res.reason ?? 'Gagal menempatkan slot.',
                                );
                              }
                            }}
                          >
                            {hint.kind === 'relocate'
                              ? 'Terapkan Relokasi'
                              : 'Pilih Slot Ini'}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="mx-detail-modal__slot-grid">
                <FormField id="q-day" label="Hari">
                  <Select
                    value={quickDay}
                    onValueChange={(val) => {
                      if (!val) return;
                      const nextDay = val as DayName;
                      setQuickDay(nextDay);
                      if (!isKbkRoom(quickRoom)) {
                        setQuickPos((prev) =>
                          Math.min(prev, getTotalPosForDay(nextDay)),
                        );
                      }
                    }}
                  >
                    <SelectTrigger id="q-day" aria-label="Hari">
                      <SelectValue>
                        {(val: string | null) => val ?? ''}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_DAYS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField id="q-room" label="Ruangan (1–48) / KBK Online">
                  <Select
                    value={String(quickRoom)}
                    onValueChange={(val) => {
                      if (!val) return;
                      const nextRoom = Number(val);
                      setQuickRoom(nextRoom);
                      if (isKbkRoom(nextRoom)) {
                        setQuickPos((prev) =>
                          isKbkPos(prev) ? prev : KBK_POS_START,
                        );
                      } else {
                        setQuickPos((prev) =>
                          isKbkPos(prev)
                            ? 1
                            : Math.min(prev, getTotalPosForDay(quickDay)),
                        );
                      }
                    }}
                  >
                    <SelectTrigger
                      id="q-room"
                      aria-label="Ruangan (1–48) / KBK Online"
                    >
                      <SelectValue>
                        {(val: string | null) => {
                          if (!val) return '';
                          const phys =
                            matrixRooms.find((r) => String(r.id) === val) ??
                            rooms.find((r) => String(r.id) === val);
                          if (phys)
                            return `#${phys.urutan} ${phys.kode} (${phys.label})`;
                          const kbk = KBK_ONLINE_ROOMS.find(
                            (r) => String(r.id) === val,
                          );
                          if (kbk) return `${kbk.kode} (${kbk.label})`;
                          return val;
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Ruang Fisik (1–48)</SelectLabel>
                        {matrixRooms.map((r) => (
                          <SelectItem key={r.id} value={String(r.id)}>
                            #{r.urutan} {r.kode} ({r.label})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                      <SelectGroup>
                        <SelectLabel>
                          KBK Malam Online (19:00–21:30)
                        </SelectLabel>
                        {KBK_ONLINE_ROOMS.map((r) => (
                          <SelectItem key={r.id} value={String(r.id)}>
                            {r.kode} ({r.label})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField
                  id="q-pos"
                  label={
                    isKbkRoom(quickRoom)
                      ? 'Pos Awal Malam (M1–M3)'
                      : `Pos Awal (1–${getTotalPosForDay(quickDay)})`
                  }
                >
                  <Select
                    value={String(quickPos)}
                    onValueChange={(val) => {
                      if (val !== null) setQuickPos(Number(val));
                    }}
                  >
                    <SelectTrigger
                      id="q-pos"
                      aria-label={
                        isKbkRoom(quickRoom)
                          ? 'Pos Awal Malam (M1–M3)'
                          : `Pos Awal (1–${getTotalPosForDay(quickDay)})`
                      }
                    >
                      <SelectValue>
                        {(val: string | null) => {
                          if (val === null) return '';
                          const p = Number(val);
                          if (isKbkRoom(quickRoom)) {
                            const matched = kbkNightSlots.find(
                              (ns) => (ns.pos ?? KBK_POS_START) === p,
                            );
                            return matched
                              ? `Malam M${p - KBK_POS_START + 1} (${matched.label})`
                              : `Malam M${p - KBK_POS_START + 1}`;
                          }
                          return p === 0 ? 'Istirahat (1 SKS)' : `Pos ${p}`;
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {isKbkRoom(quickRoom)
                        ? kbkNightSlots.map((ns) => {
                            const p = ns.pos ?? KBK_POS_START;
                            return (
                              <SelectItem key={p} value={String(p)}>
                                Malam M{p - KBK_POS_START + 1} ({ns.label})
                              </SelectItem>
                            );
                          })
                        : (() => {
                            const morningMax = getMorningMaxPos(
                              quickDay,
                              pengaturanWaktu,
                            );
                            const totalPos = getTotalPosForDay(quickDay);
                            const options = [];
                            for (let p = 1; p <= morningMax; p++) {
                              options.push(
                                <SelectItem key={p} value={String(p)}>
                                  Pos {p}
                                </SelectItem>,
                              );
                            }
                            options.push(
                              <SelectItem key="break" value="0">
                                Istirahat (1 SKS)
                              </SelectItem>,
                            );
                            for (let p = morningMax + 1; p <= totalPos; p++) {
                              options.push(
                                <SelectItem key={p} value={String(p)}>
                                  Pos {p}
                                </SelectItem>,
                              );
                            }
                            return options;
                          })()}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
            </div>

            <div className="mx-detail-modal__footer">
              {detailCourse.segments.length > 0 ? (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    parkCourse(detailCourse.id, 'Diparkir dari modal detail');
                    setDetailCourse(null);
                  }}
                >
                  Kembalikan ke Parkir
                </Button>
              ) : (
                <span />
              )}

              <div className="mx-detail-modal__footer-right">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDetailCourse(null)}
                >
                  Tutup
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() =>
                    applyMoveToSlot(
                      detailCourse.id,
                      quickDay,
                      quickRoom,
                      quickPos,
                    )
                  }
                >
                  Tempatkan di Slot Ini
                </Button>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      {/* Modal Detail Booking / Pindah Sementara / Acara Ormawa */}
      <Dialog
        open={detailOverlay !== null}
        onOpenChange={(open) => {
          if (!open) setDetailOverlay(null);
        }}
      >
        {detailOverlay ? (
          <DialogContent className="max-w-lg">
            {(() => {
              const kind = detailOverlay.bookingKind ?? 'temporary_approved';
              const isPending =
                kind === 'pj_pending' ||
                kind === 'pj_permanent_pending' ||
                kind === 'org_pending';
              const isOrg = kind === 'org_pending' || kind === 'org_approved';
              const bookerLabel =
                detailOverlay.bookedBy ?? detailOverlay.requesterName;

              return (
                <>
                  <DialogHeader>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Badge
                        tone={
                          isPending ? 'accent' : isOrg ? 'secondary' : 'primary'
                        }
                      >
                        {detailOverlay.statusLabel ??
                          (isPending
                            ? 'Menunggu ACC'
                            : isOrg
                              ? 'Acara Ormawa'
                              : 'Pindah Sementara')}
                      </Badge>
                      {detailOverlay.targetDate ? (
                        <Badge tone="secondary">
                          Tanggal: {detailOverlay.targetDate}
                        </Badge>
                      ) : null}
                    </div>
                    <DialogTitle>
                      {isOrg
                        ? (detailOverlay.eventName ?? detailOverlay.courseName)
                        : `${detailOverlay.courseCode} — ${detailOverlay.courseName}`}
                    </DialogTitle>
                    <DialogDescription>
                      {!isOrg ? (
                        <>
                          {detailOverlay.prodi} • Kelas{' '}
                          <strong>
                            {formatSemesterKelas(
                              detailOverlay.semester,
                              detailOverlay.kelas,
                            )}
                          </strong>{' '}
                          • <strong>{detailOverlay.len} SKS</strong>
                        </>
                      ) : (
                        <>
                          Organisasi:{' '}
                          <strong>{detailOverlay.requesterName}</strong>
                        </>
                      )}
                    </DialogDescription>
                  </DialogHeader>

                  {isPending ? (
                    <Alert tone="info" className="font-semibold">
                      Sedang dibooking oleh {bookerLabel}
                    </Alert>
                  ) : null}

                  <div
                    style={{
                      marginTop: '1rem',
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--color-surface-muted)',
                      border: '1px solid var(--color-border)',
                      fontSize: 'var(--text-body-sm-size)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem',
                    }}
                  >
                    <div>
                      <strong>Hari &amp; Jam:</strong> {detailOverlay.day},{' '}
                      {detailOverlay.timeDisplay}
                    </div>
                    {detailOverlay.targetDate ? (
                      <div>
                        <strong>Tanggal Berlaku:</strong>{' '}
                        {detailOverlay.targetDate}
                      </div>
                    ) : null}
                    <div>
                      <strong>Ruangan:</strong> {detailOverlay.roomKode}
                    </div>
                    <div>
                      <strong>{isOrg ? 'PIC Kegiatan' : 'Dosen'}:</strong>{' '}
                      {detailOverlay.lecturerName}
                    </div>
                    <div>
                      <strong>{isOrg ? 'Organisasi' : 'Pemohon PJ'}:</strong>{' '}
                      {detailOverlay.requesterName}
                    </div>
                    {detailOverlay.reason ? (
                      <div>
                        <strong>{isOrg ? 'Keperluan' : 'Alasan'}:</strong>{' '}
                        {detailOverlay.reason}
                      </div>
                    ) : null}
                  </div>

                  <DialogFooter>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setDetailOverlay(null)}
                    >
                      Tutup
                    </Button>
                  </DialogFooter>
                </>
              );
            })()}
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
