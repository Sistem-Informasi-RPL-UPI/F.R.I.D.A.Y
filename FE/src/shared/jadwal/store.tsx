import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest } from '../api/client';
import {
  ALL_DAYS,
  buildDayTimeSlots,
  DEFAULT_RUANGAN,
  generatePjmkToken,
  getDosenDayTimeWindow,
  getEffectiveDosenCodes,
  getMorningMaxPos,
  getSegmentTimeRange,
  getSegmentVisualSpan,
  getTotalPosForDay,
  isKbkPos,
  isKbkRoom,
  isValidPjmkToken,
  KBK_ONLINE_ROOMS,
  KBK_POS_END,
  KBK_POS_START,
  KBK_ROOM_MAX,
  matchDosenByCodeOrName,
  normalizeDecimalText,
  normalizeKebutuhanRuang,
  normalizeKodeDosen,
  normalizeProdi,
  normalizeSks,
  splitCombinedClasses,
  timeToMinutes,
  WORK_DAYS,
  type ActiveDosenMode,
  type AuditReport,
  type CourseScheduleStatus,
  type DailyTimeWindow,
  type DayName,
  type Dosen,
  type DosenStatus,
  type JadwalSegmen,
  type KebutuhanRuang,
  type KetersediaanDosen,
  type LecturerAuditMetric,
  type MataKuliah,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type Ruangan,
  type TemporaryScheduleOverlay,
  type UploadedFileChip,
} from './types';
import type { ParsedCourseRow, ParsedDosenRow } from './xlsxHelper';

export interface CandidateSegmentInput {
  day: DayName;
  room: number;
  pos: number;
  len: number;
  includeBreak?: boolean;
}

export interface PlacementValidationResult {
  valid: boolean;
  reason: string | null;
  requiresSplitConfirm?: boolean;
  splitProposal?: CandidateSegmentInput[];
  splitValid?: boolean;
  splitReason?: string | null;
  crashProposal?: [CandidateSegmentInput];
  crashValid?: boolean;
  crashReason?: string | null;
  splitMessage?: string;
}

interface RawCourseRecord {
  id: number;
  prodi: string;
  kode: string;
  nama: string;
  sks: number;
  semester: string;
  kelas: string;
  kodeDosen1: string | null;
  kodeDosen2: string | null;
  activeDosenMode?: ActiveDosenMode;
  rawDosen1: string | null;
  rawDosen2: string | null;
  kebutuhanRuang: KebutuhanRuang;
  statusAntrean: 'ready' | 'pending_dosen';
  segments: CandidateSegmentInput[];
  parkedReason: string | null;
  sourceFile: string | null;
  pjmkToken: string;
}

interface RawDosenRecord {
  kode: string;
  nama: string;
  status: DosenStatus;
  ketersediaan: KetersediaanDosen;
}

interface UndoEntry {
  description: string;
  coursesSnapshot: RawCourseRecord[];
}

interface BackendJadwalStateResponse {
  data?: {
    dosen?: Array<
      Partial<RawDosenRecord> & { ketersediaan?: Partial<KetersediaanDosen> }
    >;
    courses?: Array<Partial<MataKuliah> & { pjmkToken?: string }>;
    pengaturanWaktu?: PengaturanWaktu;
    temporaryChanges?: TemporaryScheduleOverlay[];
    roomLoans?: RoomLoanOverlay[];
  };
}

export interface JadwalStoreContextValue {
  rooms: readonly Ruangan[];
  dosenList: Dosen[];
  courses: MataKuliah[];
  readyCourses: MataKuliah[];
  pendingDosenCourses: MataKuliah[];
  scheduledCourses: MataKuliah[];
  parkedCourses: MataKuliah[];
  temporaryChanges: TemporaryScheduleOverlay[];
  roomLoans: RoomLoanOverlay[];
  pengaturanWaktu: PengaturanWaktu;
  lastAudit: AuditReport | null;
  uploadedFiles: UploadedFileChip[];
  strictConflictValidation: boolean;
  dedicatedLabRouting: boolean;
  canUndo: boolean;
  lastUndoMessage: string | null;
  setStrictConflictValidation: (enabled: boolean) => void;
  setDedicatedLabRouting: (enabled: boolean) => void;
  addDosen: (input: { kode: string; nama: string; status: DosenStatus }) => {
    ok: boolean;
    error?: string;
    warning?: string;
  };
  updateDosen: (
    oldKode: string,
    input: { kode: string; nama: string; status: DosenStatus },
  ) => { ok: boolean; error?: string; warning?: string };
  deleteDosen: (
    kode: string,
    force?: boolean,
  ) => { ok: boolean; requiresConfirm?: boolean; affectedCount: number };
  importDosenRows: (rows: ParsedDosenRow[]) => {
    importedCount: number;
    duplicateCount: number;
    duplicates: string[];
  };
  updateKetersediaanDosen: (
    kodeDosen: string,
    input: {
      hari?: DayName[];
      startTime?: string;
      endTime?: string;
      jamPerHari?: Partial<Record<DayName, DailyTimeWindow>>;
      reset?: boolean;
    },
  ) => { ok: boolean; error?: string };
  importCourseRows: (
    rows: ParsedCourseRow[],
    fileName?: string,
  ) => {
    acceptedCount: number;
    autoRegisteredDosenCount: number;
    pendingDosenCount: number;
    rejectedCount: number;
    rejectedReasons: string[];
  };
  addManualCourse: (input: {
    prodi: string;
    kode: string;
    nama: string;
    sks: number;
    semester: string;
    kelas: string;
    kodeDosen1: string;
    kodeDosen2?: string | null;
    kebutuhanRuang: KebutuhanRuang;
  }) => { ok: boolean; error?: string; createdCount: number };
  mapPendingCourseLecturers: (
    courseId: number,
    input: { kodeDosen1: string; kodeDosen2?: string | null },
  ) => { ok: boolean; error?: string };
  autoRegisterAllPendingLecturers: () => {
    registeredLecturersCount: number;
    resolvedCoursesCount: number;
  };
  deleteCourse: (courseId: number) => void;
  clearAllCourses: () => void;
  generateSchedule: () => AuditReport;
  validatePlacement: (
    courseId: number,
    candidateSegments: CandidateSegmentInput[],
    ignoreCourseIds?: number | number[],
  ) => PlacementValidationResult;
  placeCourse: (
    courseId: number,
    candidateSegments: CandidateSegmentInput[],
    confirmSplit?: boolean,
    displacedCourseIds?: number[],
  ) => PlacementValidationResult;
  relocateAndPlace: (
    courseId: number,
    candidateSegments: CandidateSegmentInput[],
    relocateCourseId: number,
    relocateSegments: CandidateSegmentInput[],
  ) => PlacementValidationResult;
  parkCourse: (courseId: number, reason?: string) => void;
  setCourseActiveDosenMode: (courseId: number, mode: ActiveDosenMode) => void;
  swapCourses: (
    courseIdA: number,
    courseIdB: number,
  ) => { valid: boolean; reason: string | null };
  undoLastScheduleAction: () => boolean;
  updatePengaturanWaktu: (next: Partial<PengaturanWaktu>) => {
    ok: boolean;
    error?: string;
  };
  refreshFromBackend: () => Promise<void>;
}

const STORAGE_KEY = 'friday_jadwal_v1_3_state';

const DEFAULT_SETTINGS: PengaturanWaktu = {
  durasiSks: 50,
  mulaiPagi: '07:00',
  istirahat: 60,
  mulaiPagiJumat: '07:00',
  mulaiSiangJumat: '13:00',
  istirahatMulai: '12:00',
  istirahatSelesai: '13:00',
  istirahatMulaiJumat: '12:00',
};

const INITIAL_DOSEN: RawDosenRecord[] = [
  {
    kode: 'DSN001',
    nama: 'Dr. Budi Santoso, M.Kom.',
    status: 'Dosen Tetap',
    ketersediaan: {
      kodeDosen: 'DSN001',
      hari: [...WORK_DAYS],
      startTime: '07:00',
      endTime: '18:00',
      isCustom: false,
    },
  },
  {
    kode: 'DSN002',
    nama: 'Siti Rahmawati, M.T.',
    status: 'Dosen Tetap',
    ketersediaan: {
      kodeDosen: 'DSN002',
      hari: ['SENIN', 'RABU', 'JUMAT'],
      startTime: '07:00',
      endTime: '15:30',
      isCustom: true,
    },
  },
  {
    kode: 'DSN003',
    nama: 'Drs. Hendra Wijaya, M.Pd.',
    status: 'Dosen Tetap',
    ketersediaan: {
      kodeDosen: 'DSN003',
      hari: [...WORK_DAYS],
      startTime: '07:00',
      endTime: '18:00',
      isCustom: false,
    },
  },
  {
    kode: 'DSN004',
    nama: 'Rina Marlina, S.Kom., M.Kom.',
    status: 'Dosen Luar',
    ketersediaan: {
      kodeDosen: 'DSN004',
      hari: ['SELASA', 'KAMIS'],
      startTime: '08:00',
      endTime: '17:00',
      isCustom: true,
    },
  },
];

const INITIAL_COURSES: RawCourseRecord[] = [
  {
    id: 1,
    prodi: 'RPL',
    kode: 'RL301',
    nama: 'Kualitas, Verifikasi, dan Validasi Perangkat Lunak',
    sks: 3,
    semester: '5',
    kelas: '5A',
    kodeDosen1: 'DSN001',
    kodeDosen2: 'DSN002',
    rawDosen1: null,
    rawDosen2: null,
    kebutuhanRuang: 'Ruang Kelas Biasa',
    statusAntrean: 'ready',
    segments: [{ day: 'SENIN', room: 1, pos: 1, len: 3 }],
    parkedReason: null,
    sourceFile: 'Template_RPL.xlsx',
    pjmkToken: 'RPL3A7K2',
  },
  {
    id: 2,
    prodi: 'PGSD',
    kode: 'GD201',
    nama: 'Pembelajaran Matematika SD',
    sks: 3,
    semester: '3',
    kelas: '3A',
    kodeDosen1: 'DSN003',
    kodeDosen2: null,
    rawDosen1: null,
    rawDosen2: null,
    kebutuhanRuang: 'Ruang Kelas Biasa',
    statusAntrean: 'ready',
    segments: [{ day: 'SENIN', room: 2, pos: 1, len: 3 }],
    parkedReason: null,
    sourceFile: 'Template_PGSD.xlsx',
    pjmkToken: 'PGSD2M9X',
  },
  {
    id: 3,
    prodi: 'Teknik Komputer',
    kode: 'TK402',
    nama: 'Praktikum Jaringan & Sistem Tertanam',
    sks: 5,
    semester: '5',
    kelas: '5B',
    kodeDosen1: 'DSN001',
    kodeDosen2: null,
    rawDosen1: null,
    rawDosen2: null,
    kebutuhanRuang: 'Laboratorium Praktikum',
    statusAntrean: 'ready',
    segments: [],
    parkedReason: 'Siap diatur di matriks atau digenerate',
    sourceFile: 'Template_TEKKOM.xlsx',
    pjmkToken: 'TK5B4P8N',
  },
  {
    id: 4,
    prodi: 'PMM',
    kode: 'MM105',
    nama: 'Literasi Teknologi & Media Digital',
    sks: 2,
    semester: '1',
    kelas: '1A',
    kodeDosen1: 'DSN004',
    kodeDosen2: null,
    rawDosen1: null,
    rawDosen2: null,
    kebutuhanRuang: 'Online',
    statusAntrean: 'ready',
    segments: [],
    parkedReason: 'Mata kuliah Online/Daring',
    sourceFile: 'Template_PMM.xlsx',
    pjmkToken: 'PMM4C6W3',
  },
];

function shouldSyncWithBackend(): boolean {
  // Only fire network requests to backend when VITE_API_ORIGIN is explicitly configured in environment,
  // and keep Vitest unit/component tests deterministic even when local .env sets VITE_API_ORIGIN.
  if (import.meta.env.MODE === 'test') {
    return false;
  }
  return Boolean(import.meta.env.VITE_API_ORIGIN);
}

function hydrateCourse(
  raw: RawCourseRecord,
  dosenMap: Map<string, RawDosenRecord>,
  roomsMap: Map<number, Ruangan>,
  settings: PengaturanWaktu,
): MataKuliah {
  const isSplit = raw.segments.length > 1;
  const totalSegs = raw.segments.length;

  const formattedSegments: JadwalSegmen[] = raw.segments.map((seg, idx) => {
    const includeBreak = Boolean(seg.includeBreak);
    const tr = getSegmentTimeRange(
      seg.day,
      seg.pos,
      seg.len,
      settings,
      includeBreak,
    );
    const roomObj = roomsMap.get(seg.room);
    return {
      segmenKe: idx + 1,
      badgeLabel: isSplit ? `(${idx + 1}/${totalSegs})` : null,
      day: seg.day,
      room: seg.room,
      roomKode: roomObj?.kode ?? `R-${seg.room}`,
      roomLabel: roomObj?.label ?? 'Ruang Kelas',
      gedung: roomObj?.gedung ?? 'Gedung B',
      pos: seg.pos,
      len: seg.len,
      includeBreak,
      startTime: tr.startTime,
      endTime: tr.endTime,
      timeDisplay: tr.label,
    };
  });

  const d1 = raw.kodeDosen1 ? (dosenMap.get(raw.kodeDosen1) ?? null) : null;
  const d2 = raw.kodeDosen2 ? (dosenMap.get(raw.kodeDosen2) ?? null) : null;

  let status: CourseScheduleStatus = 'Diparkir';
  if (raw.statusAntrean === 'pending_dosen') {
    status = 'Dosen Belum Terdaftar';
  } else if (isSplit) {
    status = 'Terpisah';
  } else if (formattedSegments.length === 1) {
    status = 'Terjadwal';
  } else if (raw.kebutuhanRuang === 'Online') {
    status = 'Online';
  }

  const sksDisplay = isSplit
    ? `${raw.sks} (${formattedSegments.map((s) => s.len).join('+')})`
    : String(raw.sks);

  let hariDisplay = '-';
  let timeDisplay = '-';
  let ruangDisplay = '-';

  if (formattedSegments.length > 0) {
    const first = formattedSegments[0]!;
    hariDisplay = first.day;
    ruangDisplay = first.roomKode;
    timeDisplay = formattedSegments
      .map((s) =>
        isSplit && s.badgeLabel
          ? `${s.timeDisplay} ${s.badgeLabel}`
          : s.timeDisplay,
      )
      .join(' & ');
  } else if (raw.kebutuhanRuang === 'Online') {
    ruangDisplay = 'Online';
    timeDisplay = 'Daring / Online';
  }

  return {
    id: raw.id,
    prodi: raw.prodi,
    kode: raw.kode,
    nama: raw.nama,
    sks: raw.sks,
    sksDisplay,
    semester: raw.semester,
    kelas: raw.kelas,
    cohort: `${raw.prodi}|${raw.semester}|${raw.kelas}`,
    kodeDosen1: raw.kodeDosen1,
    kodeDosen2: raw.kodeDosen2,
    activeDosenMode: raw.activeDosenMode ?? 'both',
    rawDosen1: raw.rawDosen1,
    rawDosen2: raw.rawDosen2,
    dosen1: d1
      ? {
          kode: d1.kode,
          nama: d1.nama,
          status: d1.status,
          display: `${d1.kode} ${d1.nama}`,
        }
      : null,
    dosen2: d2
      ? {
          kode: d2.kode,
          nama: d2.nama,
          status: d2.status,
          display: `${d2.kode} ${d2.nama}`,
        }
      : null,
    kebutuhanRuang: raw.kebutuhanRuang,
    statusAntrean: raw.statusAntrean,
    status,
    isSplit,
    segments: formattedSegments,
    hariDisplay,
    timeDisplay,
    ruangDisplay,
    parkedReason: raw.parkedReason,
    sourceFile: raw.sourceFile,
    pjmkToken: raw.pjmkToken,
  };
}

function evaluatePlacementAgainstList(
  targetCourse: RawCourseRecord,
  candidateSegments: CandidateSegmentInput[],
  allCoursesList: RawCourseRecord[],
  strict: boolean,
  dosenMap: Map<string, RawDosenRecord>,
  roomsMap: Map<number, Ruangan>,
  pengaturanWaktu: PengaturanWaktu,
  ignoreCourseIds?: number | number[],
): PlacementValidationResult {
  const ignoreSet = new Set<number>(
    Array.isArray(ignoreCourseIds)
      ? ignoreCourseIds
      : ignoreCourseIds !== undefined
        ? [ignoreCourseIds]
        : [],
  );
  if (candidateSegments.length === 0) {
    return { valid: true, reason: null };
  }

  // Single segment touching or crossing break row: offer two choices (split/jump vs crash as 1 SKS)
  if (candidateSegments.length === 1) {
    const seg = candidateSegments[0]!;
    const includeBreak = Boolean(seg.includeBreak);
    const morningMax = getMorningMaxPos(seg.day, pengaturanWaktu);
    const endPos = seg.pos + seg.len - 1;
    const touchesBreak =
      seg.pos === 0 ||
      (seg.pos >= 1 && seg.pos <= morningMax && endPos > morningMax);

    if (!includeBreak && touchesBreak) {
      const splitProposal: CandidateSegmentInput[] =
        seg.pos === 0
          ? [
              {
                day: seg.day,
                room: seg.room,
                pos: morningMax + 1,
                len: seg.len,
                includeBreak: false,
              },
            ]
          : [
              {
                day: seg.day,
                room: seg.room,
                pos: seg.pos,
                len: morningMax - seg.pos + 1,
                includeBreak: false,
              },
              {
                day: seg.day,
                room: seg.room,
                pos: morningMax + 1,
                len: seg.len - (morningMax - seg.pos + 1),
                includeBreak: false,
              },
            ];

      const crashProposal: [CandidateSegmentInput] = [
        {
          day: seg.day,
          room: seg.room,
          pos: seg.pos,
          len: seg.len,
          includeBreak: true,
        },
      ];

      const splitValidation = evaluatePlacementAgainstList(
        targetCourse,
        splitProposal,
        allCoursesList,
        strict,
        dosenMap,
        roomsMap,
        pengaturanWaktu,
        ignoreCourseIds,
      );
      const crashValidation = evaluatePlacementAgainstList(
        targetCourse,
        crashProposal,
        allCoursesList,
        strict,
        dosenMap,
        roomsMap,
        pengaturanWaktu,
        ignoreCourseIds,
      );

      if (!splitValidation.valid && !crashValidation.valid) {
        return {
          valid: false,
          reason: splitValidation.reason ?? crashValidation.reason,
        };
      }

      const len1 = morningMax - seg.pos + 1;
      const len2 = seg.len - len1;
      const msg =
        seg.pos === 0
          ? `Mata kuliah ini (${seg.len} SKS) diletakkan pada jam istirahat. Pilih tabrak jam istirahat (istirahat dihitung 1 SKS) atau lompat dilanjutkan setelah istirahat?`
          : `Mata kuliah ini (${seg.len} SKS) akan menabrak jam istirahat. Pecah menjadi ${len1} SKS sebelum istirahat dan ${len2} SKS sesudah istirahat?`;

      return {
        valid: false,
        requiresSplitConfirm: true,
        splitProposal,
        splitValid: splitValidation.valid,
        splitReason: splitValidation.reason,
        crashProposal,
        crashValid: crashValidation.valid,
        crashReason: crashValidation.reason,
        splitMessage: msg,
        reason: msg,
      };
    }
  }

  if (candidateSegments.length === 2) {
    const [s1, s2] = candidateSegments as [
      CandidateSegmentInput,
      CandidateSegmentInput,
    ];
    if (s1.day !== s2.day || s1.room !== s2.room) {
      return {
        valid: false,
        reason:
          'Kedua segmen mata kuliah terpecah harus berada pada hari dan ruangan yang sama.',
      };
    }
  }

  for (const seg of candidateSegments) {
    const includeBreak = Boolean(seg.includeBreak);
    const dayTotalPos = getTotalPosForDay(seg.day);
    const segIsKbkRoom = isKbkRoom(seg.room);
    const segIsKbkPos = isKbkPos(seg.pos);

    if (seg.room < 1 || seg.room > KBK_ROOM_MAX) {
      return {
        valid: false,
        reason: `Nomor ruangan ${seg.room} tidak valid (harus 1–48 atau KBK Online 49–53).`,
      };
    }
    if (segIsKbkRoom) {
      if (!segIsKbkPos || seg.pos + seg.len - 1 > KBK_POS_END) {
        return {
          valid: false,
          reason: `Slot KBK Malam Online hanya menyediakan 3 Pos malam (M1–M3, 19:00–21:30) untuk maksimal 3 SKS.`,
        };
      }
    } else if (segIsKbkPos) {
      return {
        valid: false,
        reason:
          'Slot malam (Pos M1–M3) hanya dapat digunakan pada Ruang KBK Online.',
      };
    }

    const span = getSegmentVisualSpan(
      seg.day,
      seg.pos,
      seg.len,
      includeBreak,
      pengaturanWaktu,
    );
    if (!span.valid) {
      return {
        valid: false,
        reason: segIsKbkRoom
          ? `Slot KBK Malam Online hanya menyediakan 3 Pos malam (M1–M3, 19:00–21:30).`
          : `Sisa slot waktu pada sesi siang tidak cukup untuk ${seg.len} SKS (melebihi Pos ${dayTotalPos} untuk hari ${seg.day}).`,
      };
    }

    if (strict && !segIsKbkRoom) {
      const tr = getSegmentTimeRange(
        seg.day,
        seg.pos,
        seg.len,
        pengaturanWaktu,
        includeBreak,
      );
      const segStart = timeToMinutes(tr.startTime);
      const segEnd = timeToMinutes(tr.endTime);

      for (const code of getEffectiveDosenCodes(targetCourse)) {
        const d = dosenMap.get(code);
        if (!d) continue;
        const k = d.ketersediaan;
        if (!k.hari.includes(seg.day)) {
          return {
            valid: false,
            reason: `Dosen ${d.kode} (${d.nama}) tidak mengajar pada hari ${seg.day}.`,
          };
        }
        const dayWin = getDosenDayTimeWindow(k, seg.day);
        const allowStart = timeToMinutes(dayWin.startTime);
        // Allow 10-minute grace for 17:00 default end time so Pos 11 (16:20-17:10 at 50m/SKS) remains valid
        const rawEnd = timeToMinutes(dayWin.endTime);
        const allowEnd = dayWin.endTime === '17:00' ? rawEnd + 10 : rawEnd;
        if (segStart < allowStart || segEnd > allowEnd) {
          return {
            valid: false,
            reason: `Jam slot (${tr.label}) berada di luar jam ketersediaan Dosen ${d.kode} (${d.nama} pada hari ${seg.day}: ${dayWin.startTime}–${dayWin.endTime}).`,
          };
        }
      }
    }

    for (const other of allCoursesList) {
      if (other.id === targetCourse.id || ignoreSet.has(other.id)) {
        continue;
      }
      for (const otherSeg of other.segments) {
        if (otherSeg.day !== seg.day) continue;
        if (isKbkPos(seg.pos) !== isKbkPos(otherSeg.pos)) continue;
        const otherSpan = getSegmentVisualSpan(
          otherSeg.day,
          otherSeg.pos,
          otherSeg.len,
          Boolean(otherSeg.includeBreak),
          pengaturanWaktu,
        );
        if (!otherSpan.valid) continue;
        const overlaps =
          Math.max(span.startIdx, otherSpan.startIdx) <=
          Math.min(span.endIdx, otherSpan.endIdx);
        if (!overlaps) continue;
        const hitIdx = Math.max(span.startIdx, otherSpan.startIdx);
        const hitSlot = span.slots[hitIdx];
        const hitLabel = hitSlot?.isBreak
          ? 'Jam Istirahat'
          : isKbkPos(seg.pos)
            ? `Malam M${(hitSlot?.pos ?? seg.pos) - KBK_POS_START + 1}`
            : `Pos ${hitSlot?.pos ?? seg.pos}`;

        // 1. Room conflict
        if (otherSeg.room === seg.room) {
          const roomKode = roomsMap.get(seg.room)?.kode ?? `Ruang ${seg.room}`;
          return {
            valid: false,
            reason: `Bentrok ruangan ${roomKode} pada hari ${seg.day} ${hitLabel} dengan MK ${other.kode} (${other.prodi} ${other.semester}${other.kelas}).`,
          };
        }

        if (!strict) continue;

        // 2. Lecturer conflict
        const myCodes = getEffectiveDosenCodes(targetCourse);
        const otherCodes = getEffectiveDosenCodes(other);
        const sharedCode = myCodes.find((c) => otherCodes.includes(c));
        if (sharedCode) {
          const d = dosenMap.get(sharedCode);
          const otherRoomKode =
            roomsMap.get(otherSeg.room)?.kode ?? `Ruang ${otherSeg.room}`;
          return {
            valid: false,
            reason: `Bentrok dosen ${sharedCode} (${d?.nama ?? sharedCode}) pada hari ${seg.day} ${hitLabel} dengan MK ${other.kode} di ${otherRoomKode}.`,
          };
        }

        // 3. Student Cohort conflict (Prodi|Semester|Kelas)
        const myCohort = `${targetCourse.prodi}|${targetCourse.semester}|${targetCourse.kelas}`;
        const otherCohort = `${other.prodi}|${other.semester}|${other.kelas}`;
        if (myCohort === otherCohort) {
          const otherRoomKode =
            roomsMap.get(otherSeg.room)?.kode ?? `Ruang ${otherSeg.room}`;
          return {
            valid: false,
            reason: `Bentrok kelompok mahasiswa (${targetCourse.prodi} Semester ${targetCourse.semester} Kelas ${targetCourse.kelas}) pada hari ${seg.day} ${hitLabel} dengan MK ${other.kode} di ${otherRoomKode}.`,
          };
        }
      }
    }
  }

  return { valid: true, reason: null };
}

function buildCourseUniqueKey(
  prodi: string,
  kode: string,
  nama: string,
  semester: string,
  kelas: string,
): string {
  const normKode = kode.trim().toUpperCase();
  const isPlaceholder =
    normKode === '' || normKode === '-' || normKode.includes('BELUM TERSEDIA');
  // When course code is not available yet ([Data Belum Tersedia]), include course name so distinct courses are not treated as duplicates
  return isPlaceholder
    ? `${prodi}|${normKode}|${nama.trim()}|${semester}|${kelas}`.toUpperCase()
    : `${prodi}|${normKode}|${semester}|${kelas}`.toUpperCase();
}

function compareNaturalAscii(a: string, b: string): number {
  const normA = a.trim().toUpperCase();
  const normB = b.trim().toUpperCase();
  if (normA === normB) return 0;

  const tokensA = normA.match(/\d+|\D+/g) ?? [];
  const tokensB = normB.match(/\d+|\D+/g) ?? [];
  const count = Math.min(tokensA.length, tokensB.length);

  for (let i = 0; i < count; i++) {
    const ta = tokensA[i]!;
    const tb = tokensB[i]!;
    if (ta === tb) continue;
    const isNumA = /^\d+$/.test(ta);
    const isNumB = /^\d+$/.test(tb);
    if (isNumA && isNumB) {
      const diff = Number(ta) - Number(tb);
      if (diff !== 0) return diff;
      if (ta.length !== tb.length) return ta.length - tb.length;
      continue;
    }
    return ta < tb ? -1 : 1;
  }

  return tokensA.length - tokensB.length;
}

function normalizeWorkDaysOrder(
  days: readonly string[] | undefined,
  fallbackToAllDays = false,
): DayName[] {
  const upperSet = new Set(
    (days ?? []).map((d) => String(d).trim().toUpperCase()),
  );
  const ordered = WORK_DAYS.filter((day) => upperSet.has(day));
  if (ordered.length > 0) return ordered;
  return fallbackToAllDays ? [...WORK_DAYS] : [];
}

function compareCoursesCanonically(
  a: RawCourseRecord,
  b: RawCourseRecord,
  dosenMap: Map<string, RawDosenRecord>,
): number {
  const aDosen1 = a.kodeDosen1
    ? (dosenMap.get(a.kodeDosen1)?.nama ?? a.kodeDosen1)
    : '';
  const bDosen1 = b.kodeDosen1
    ? (dosenMap.get(b.kodeDosen1)?.nama ?? b.kodeDosen1)
    : '';
  const aDosen2 = a.kodeDosen2
    ? (dosenMap.get(a.kodeDosen2)?.nama ?? a.kodeDosen2)
    : '';
  const bDosen2 = b.kodeDosen2
    ? (dosenMap.get(b.kodeDosen2)?.nama ?? b.kodeDosen2)
    : '';

  const pairs: ReadonlyArray<readonly [string, string]> = [
    [normalizeProdi(a.prodi), normalizeProdi(b.prodi)],
    [a.semester, b.semester],
    [a.kode, b.kode],
    [a.nama, b.nama],
    [a.kelas, b.kelas],
    [a.kebutuhanRuang, b.kebutuhanRuang],
  ];

  for (const [left, right] of pairs) {
    const cmp = compareNaturalAscii(left, right);
    if (cmp !== 0) return cmp;
  }

  if (a.sks !== b.sks) {
    return b.sks - a.sks;
  }

  const dosenPairs: ReadonlyArray<readonly [string, string]> = [
    [aDosen1, bDosen1],
    [aDosen2, bDosen2],
  ];
  for (const [left, right] of dosenPairs) {
    const cmp = compareNaturalAscii(left, right);
    if (cmp !== 0) return cmp;
  }

  return a.id - b.id;
}

const JadwalStoreContext = createContext<JadwalStoreContextValue | null>(null);

function loadInitialState(): {
  dosen: RawDosenRecord[];
  courses: RawCourseRecord[];
  pengaturanWaktu: PengaturanWaktu;
} {
  let dosen: RawDosenRecord[] = INITIAL_DOSEN;
  let courses: RawCourseRecord[] = INITIAL_COURSES;
  let pengaturanWaktu: PengaturanWaktu = DEFAULT_SETTINGS;

  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          dosen?: RawDosenRecord[];
          courses?: RawCourseRecord[];
          pengaturanWaktu?: PengaturanWaktu;
        };
        if (Array.isArray(parsed.dosen) && parsed.dosen.length > 0) {
          dosen = parsed.dosen.map((d) => ({
            ...d,
            ketersediaan: {
              ...d.ketersediaan,
              endTime:
                !d.ketersediaan.isCustom && d.ketersediaan.endTime === '17:00'
                  ? '18:00'
                  : d.ketersediaan.endTime,
            },
          }));
        }
        if (parsed.pengaturanWaktu) {
          pengaturanWaktu = {
            ...DEFAULT_SETTINGS,
            ...parsed.pengaturanWaktu,
          };
        }
        if (Array.isArray(parsed.courses)) {
          courses = parsed.courses.map((c) => {
            const validSegs = (c.segments ?? []).every(
              (s) =>
                getSegmentVisualSpan(
                  s.day,
                  s.pos,
                  s.len,
                  Boolean(s.includeBreak),
                  pengaturanWaktu,
                ).valid,
            );
            return validSegs
              ? c
              : {
                  ...c,
                  segments: [],
                  parkedReason:
                    'Dikembalikan ke parkir karena penyesuaian batas jam sore (07:00–17:00)',
                };
          });
        }
      }
    } catch {
      // Fallback to initial seed
    }
  }

  // Auto-migrate any pending_dosen rows so their lecturers are automatically added to Kelola Dosen
  if (courses.some((c) => c.statusAntrean === 'pending_dosen')) {
    const nextDosen = [...dosen];
    const usedCodes = new Set(nextDosen.map((d) => d.kode.toUpperCase()));
    let seq = nextDosen.length + 1;

    const registerIfMissing = (rawText: string | null): string | null => {
      const clean = (rawText ?? '').trim();
      if (
        !clean ||
        clean === '-' ||
        clean === 'Dosen 1 kosong' ||
        clean === 'Dosen kosong (dihapus)'
      ) {
        return null;
      }
      const existing = matchDosenByCodeOrName(clean, nextDosen);
      if (existing) return existing.kode;

      const codePrefixMatch = /^([A-Z]{1,6}\d{1,5})\s*[-–:]\s*(.+)$/i.exec(
        clean,
      );
      let kode = codePrefixMatch?.[1]?.toUpperCase() ?? '';
      const nama = codePrefixMatch?.[2]?.trim() || clean;

      if (!kode || usedCodes.has(kode)) {
        do {
          kode = `DSN${String(seq++).padStart(3, '0')}`;
        } while (usedCodes.has(kode));
      }

      usedCodes.add(kode);
      nextDosen.push({
        kode,
        nama,
        status: 'Dosen Tetap',
        ketersediaan: {
          kodeDosen: kode,
          hari: [...WORK_DAYS],
          startTime: '07:00',
          endTime: '18:00',
          isCustom: false,
        },
      });
      return kode;
    };

    courses = courses.map((mk) => {
      if (mk.statusAntrean !== 'pending_dosen') return mk;
      const k1 =
        mk.kodeDosen1 ??
        registerIfMissing(mk.rawDosen1) ??
        nextDosen[0]?.kode ??
        null;
      const k2 =
        mk.kodeDosen2 ??
        (mk.rawDosen2 ? registerIfMissing(mk.rawDosen2) : null);
      if (!k1) return mk;
      return {
        ...mk,
        kodeDosen1: k1,
        kodeDosen2: k2 && k2 !== k1 ? k2 : null,
        rawDosen1: null,
        rawDosen2: null,
        statusAntrean: 'ready' as const,
      };
    });
    dosen = nextDosen;
  }

  // Backfill immutable PJMK claim tokens for any legacy saved courses missing one
  const usedTokens = new Set<string>();
  courses = courses.map((mk) => {
    if (isValidPjmkToken(mk.pjmkToken) && !usedTokens.has(mk.pjmkToken)) {
      usedTokens.add(mk.pjmkToken);
      return mk;
    }
    const token = generatePjmkToken(usedTokens);
    usedTokens.add(token);
    return { ...mk, pjmkToken: token };
  });

  return { dosen, courses, pengaturanWaktu };
}

export function JadwalProvider({ children }: { children: ReactNode }) {
  const [initialState] = useState(loadInitialState);
  const [rawDosen, setRawDosen] = useState<RawDosenRecord[]>(
    initialState.dosen,
  );
  const [rawCourses, setRawCourses] = useState<RawCourseRecord[]>(
    initialState.courses,
  );
  const [pengaturanWaktu, setPengaturanWaktu] = useState<PengaturanWaktu>(
    initialState.pengaturanWaktu,
  );

  const rawDosenRef = useRef<RawDosenRecord[]>(initialState.dosen);
  const rawCoursesRef = useRef<RawCourseRecord[]>(initialState.courses);
  const pengaturanWaktuRef = useRef<PengaturanWaktu>(
    initialState.pengaturanWaktu,
  );

  const updateRawDosen = useCallback(
    (
      updater:
        RawDosenRecord[] | ((prev: RawDosenRecord[]) => RawDosenRecord[]),
    ): RawDosenRecord[] => {
      const next =
        typeof updater === 'function' ? updater(rawDosenRef.current) : updater;
      rawDosenRef.current = next;
      setRawDosen(next);
      return next;
    },
    [],
  );

  const updateRawCourses = useCallback(
    (
      updater:
        RawCourseRecord[] | ((prev: RawCourseRecord[]) => RawCourseRecord[]),
    ): RawCourseRecord[] => {
      const next =
        typeof updater === 'function'
          ? updater(rawCoursesRef.current)
          : updater;
      rawCoursesRef.current = next;
      setRawCourses(next);
      return next;
    },
    [],
  );

  const updatePengaturanWaktuState = useCallback(
    (next: PengaturanWaktu): PengaturanWaktu => {
      pengaturanWaktuRef.current = next;
      setPengaturanWaktu(next);
      return next;
    },
    [],
  );

  const [lastAudit, setLastAudit] = useState<AuditReport | null>(null);
  const [temporaryChanges, setTemporaryChanges] = useState<
    TemporaryScheduleOverlay[]
  >([]);
  const [roomLoans, setRoomLoans] = useState<RoomLoanOverlay[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileChip[]>([]);
  const [strictConflictValidation, setStrictConflictValidation] =
    useState<boolean>(true);
  const [dedicatedLabRouting, setDedicatedLabRouting] = useState<boolean>(true);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [lastUndoMessage, setLastUndoMessage] = useState<string | null>(null);

  const syncSnapshotToBackend = useCallback(
    (snapshot: {
      dosen: RawDosenRecord[];
      courses: RawCourseRecord[];
      pengaturanWaktu: PengaturanWaktu;
      lastAudit?: AuditReport | null;
    }) => {
      if (!shouldSyncWithBackend()) return;
      void apiRequest('/api/v1/jadwal/sync', {
        method: 'POST',
        body: JSON.stringify(snapshot),
      }).catch(() => {});
    },
    [],
  );

  const refreshFromBackend = useCallback(async () => {
    if (!shouldSyncWithBackend()) return;
    try {
      const res =
        await apiRequest<BackendJadwalStateResponse>('/api/v1/jadwal');

      let remoteDosen = res.data?.dosen;
      if (!Array.isArray(remoteDosen) || remoteDosen.length === 0) {
        try {
          const dosenRes = await apiRequest<{
            data?: Array<
              Partial<RawDosenRecord> & {
                ketersediaan?: Partial<KetersediaanDosen>;
              }
            >;
          }>('/api/v1/dosen');
          if (Array.isArray(dosenRes.data) && dosenRes.data.length > 0) {
            remoteDosen = dosenRes.data;
          }
        } catch {
          // Ignore fallback errors if /api/v1/dosen is unavailable
        }
      }

      if (Array.isArray(remoteDosen) && remoteDosen.length > 0) {
        const mappedDosen: RawDosenRecord[] = [];
        for (const d of remoteDosen) {
          const kode = normalizeKodeDosen(d.kode ?? '');
          if (!kode || kode === '-') continue;
          const nama = (d.nama ?? '').trim() || kode;
          const status: DosenStatus =
            d.status === 'Dosen Luar' ? 'Dosen Luar' : 'Dosen Tetap';
          const isCustom = Boolean(d.ketersediaan?.isCustom);
          const rawEnd = d.ketersediaan?.endTime?.trim() || '18:00';
          const endTime = !isCustom && rawEnd === '17:00' ? '18:00' : rawEnd;
          mappedDosen.push({
            kode,
            nama,
            status,
            ketersediaan: {
              kodeDosen: kode,
              hari: normalizeWorkDaysOrder(
                d.ketersediaan?.hari as string[] | undefined,
                true,
              ),
              startTime: d.ketersediaan?.startTime?.trim() || '07:00',
              endTime,
              jamPerHari: d.ketersediaan?.jamPerHari,
              isCustom,
            },
          });
        }
        if (mappedDosen.length > 0) {
          updateRawDosen(mappedDosen);
        }
      }

      const remoteCourses = res.data?.courses;
      if (Array.isArray(remoteCourses) && remoteCourses.length > 0) {
        const existingTokensById = new Map(
          rawCoursesRef.current.map((c) => [c.id, c.pjmkToken]),
        );
        const usedTokens = new Set<string>();
        const mapped: RawCourseRecord[] = remoteCourses.map((c, idx) => {
          const id = typeof c.id === 'number' ? c.id : idx + 1;
          const candidateToken = c.pjmkToken ?? existingTokensById.get(id);
          const pjmkToken =
            isValidPjmkToken(candidateToken) && !usedTokens.has(candidateToken!)
              ? candidateToken!
              : generatePjmkToken(usedTokens);
          usedTokens.add(pjmkToken);

          return {
            id,
            prodi: c.prodi ?? 'RPL',
            kode: c.kode ?? '',
            nama: c.nama ?? '',
            sks: typeof c.sks === 'number' ? c.sks : 0,
            semester: c.semester ?? '1',
            kelas: c.kelas ?? 'A',
            kodeDosen1: c.kodeDosen1 ?? null,
            kodeDosen2: c.kodeDosen2 ?? null,
            activeDosenMode: c.activeDosenMode,
            rawDosen1: c.rawDosen1 ?? null,
            rawDosen2: c.rawDosen2 ?? null,
            kebutuhanRuang: c.kebutuhanRuang ?? 'Ruang Kelas Biasa',
            statusAntrean: c.statusAntrean ?? 'ready',
            segments: Array.isArray(c.segments)
              ? c.segments.map((s) => ({
                  day: s.day,
                  room: s.room,
                  pos: s.pos,
                  len: s.len,
                  includeBreak: Boolean(s.includeBreak),
                }))
              : [],
            parkedReason: c.parkedReason ?? null,
            sourceFile: c.sourceFile ?? null,
            pjmkToken,
          };
        });
        updateRawCourses(mapped);
      }

      if (res.data?.pengaturanWaktu) {
        updatePengaturanWaktuState({
          ...DEFAULT_SETTINGS,
          ...res.data.pengaturanWaktu,
        });
      }

      if (Array.isArray(res.data?.temporaryChanges)) {
        setTemporaryChanges(res.data.temporaryChanges);
      }
      if (Array.isArray(res.data?.roomLoans)) {
        setRoomLoans(res.data.roomLoans);
      }
    } catch {
      // Ignore network/auth errors when backend jadwal state is unavailable
    }
  }, [updatePengaturanWaktuState, updateRawCourses, updateRawDosen]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshFromBackend();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshFromBackend]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          dosen: rawDosen,
          courses: rawCourses,
          pengaturanWaktu,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [rawDosen, rawCourses, pengaturanWaktu]);

  const rooms = DEFAULT_RUANGAN;
  const roomsMap = useMemo(
    () => new Map([...rooms, ...KBK_ONLINE_ROOMS].map((r) => [r.id, r])),
    [rooms],
  );
  const dosenMap = useMemo(
    () => new Map(rawDosen.map((d) => [d.kode, d])),
    [rawDosen],
  );

  const courses = useMemo(
    () =>
      rawCourses.map((c) =>
        hydrateCourse(c, dosenMap, roomsMap, pengaturanWaktu),
      ),
    [rawCourses, dosenMap, roomsMap, pengaturanWaktu],
  );

  const readyCourses = useMemo(
    () => courses.filter((c) => c.statusAntrean === 'ready'),
    [courses],
  );

  const pendingDosenCourses = useMemo(
    () => courses.filter((c) => c.statusAntrean === 'pending_dosen'),
    [courses],
  );

  const scheduledCourses = useMemo(
    () => readyCourses.filter((c) => c.segments.length > 0),
    [readyCourses],
  );

  const parkedCourses = useMemo(
    () => readyCourses.filter((c) => c.segments.length === 0),
    [readyCourses],
  );

  const dosenList: Dosen[] = useMemo(() => {
    return rawDosen.map((d) => {
      const myCourses = courses.filter(
        (mk) => mk.kodeDosen1 === d.kode || mk.kodeDosen2 === d.kode,
      );
      return {
        kode: d.kode,
        nama: d.nama,
        status: d.status,
        jumlahMk: myCourses.length,
        totalSks: myCourses.reduce((acc, c) => acc + c.sks, 0),
        mataKuliah: myCourses.map((c) => ({
          id: c.id,
          kode: c.kode,
          nama: c.nama,
          prodi: c.prodi,
          semester: c.semester,
          kelas: c.kelas,
          sks: c.sks,
        })),
        ketersediaan: d.ketersediaan,
      };
    });
  }, [rawDosen, courses]);

  const resolvePendingCoursesWithDosen = useCallback(
    (nextDosenList: RawDosenRecord[], currentCourses: RawCourseRecord[]) => {
      return currentCourses.map((mk) => {
        if (mk.statusAntrean !== 'pending_dosen') return mk;
        let kode1 = mk.kodeDosen1;
        let kode2 = mk.kodeDosen2;
        if (!kode1 && mk.rawDosen1) {
          const matched1 = matchDosenByCodeOrName(mk.rawDosen1, nextDosenList);
          if (matched1) kode1 = matched1.kode;
        }
        if (!kode2 && mk.rawDosen2) {
          const matched2 = matchDosenByCodeOrName(mk.rawDosen2, nextDosenList);
          if (matched2) kode2 = matched2.kode;
        }
        const d1Ok = Boolean(kode1);
        const d2Ok = Boolean(kode2) || !mk.rawDosen2;
        if (d1Ok && d2Ok) {
          return {
            ...mk,
            kodeDosen1: kode1,
            kodeDosen2: kode2,
            rawDosen1: null,
            rawDosen2: null,
            statusAntrean: 'ready' as const,
          };
        }
        return {
          ...mk,
          kodeDosen1: kode1,
          kodeDosen2: kode2,
        };
      });
    },
    [],
  );

  const addDosen = useCallback(
    (input: { kode: string; nama: string; status: DosenStatus }) => {
      const kode = normalizeKodeDosen(input.kode);
      const nama = input.nama.trim();
      if (!kode || !nama) {
        return { ok: false, error: 'Kode Dosen dan Nama Dosen wajib diisi.' };
      }
      const currentDosen = rawDosenRef.current;
      if (currentDosen.some((d) => d.kode === kode)) {
        return {
          ok: false,
          error: `Kode dosen ${kode} sudah terdaftar. Gunakan kode unik yang lain.`,
        };
      }
      const duplicateName = currentDosen.some(
        (d) => d.nama.trim().toLowerCase() === nama.toLowerCase(),
      );
      const newRecord: RawDosenRecord = {
        kode,
        nama,
        status: input.status,
        ketersediaan: {
          kodeDosen: kode,
          hari: [...WORK_DAYS],
          startTime: '07:00',
          endTime: '18:00',
          isCustom: false,
        },
      };
      const nextDosen = updateRawDosen((prev) => [...prev, newRecord]);
      updateRawCourses((prev) =>
        resolvePendingCoursesWithDosen(nextDosen, prev),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest('/api/v1/dosen', {
          method: 'POST',
          body: JSON.stringify({ kode, nama, status: input.status }),
        }).catch(() => {});
      }

      return {
        ok: true,
        warning: duplicateName
          ? `Peringatan: Nama dosen "${nama}" sudah pernah terdaftar dengan kode lain.`
          : undefined,
      };
    },
    [resolvePendingCoursesWithDosen, updateRawCourses, updateRawDosen],
  );

  const updateDosen = useCallback(
    (
      oldKode: string,
      input: { kode: string; nama: string; status: DosenStatus },
    ) => {
      const normOld = normalizeKodeDosen(oldKode);
      const newKode = normalizeKodeDosen(input.kode);
      const nama = input.nama.trim();
      if (!newKode || !nama) {
        return { ok: false, error: 'Kode Dosen dan Nama Dosen wajib diisi.' };
      }
      const currentDosen = rawDosenRef.current;
      if (newKode !== normOld && currentDosen.some((d) => d.kode === newKode)) {
        return {
          ok: false,
          error: `Kode dosen ${newKode} sudah digunakan oleh dosen lain.`,
        };
      }
      const duplicateName = currentDosen.some(
        (d) =>
          d.kode !== normOld &&
          d.nama.trim().toLowerCase() === nama.toLowerCase(),
      );

      updateRawDosen((prev) =>
        prev.map((d) =>
          d.kode === normOld
            ? {
                ...d,
                kode: newKode,
                nama,
                status: input.status,
                ketersediaan: { ...d.ketersediaan, kodeDosen: newKode },
              }
            : d,
        ),
      );
      updateRawCourses((prev) =>
        prev.map((mk) => ({
          ...mk,
          kodeDosen1: mk.kodeDosen1 === normOld ? newKode : mk.kodeDosen1,
          kodeDosen2: mk.kodeDosen2 === normOld ? newKode : mk.kodeDosen2,
        })),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest(`/api/v1/dosen/${encodeURIComponent(normOld)}`, {
          method: 'PUT',
          body: JSON.stringify({ kode: newKode, nama, status: input.status }),
        }).catch(() => {});
      }

      return {
        ok: true,
        warning: duplicateName
          ? `Peringatan: Nama dosen "${nama}" juga dimiliki oleh kode dosen lain.`
          : undefined,
      };
    },
    [updateRawCourses, updateRawDosen],
  );

  const deleteDosen = useCallback(
    (kode: string, force = false) => {
      const target = normalizeKodeDosen(kode);
      const affected = rawCoursesRef.current.filter(
        (mk) => mk.kodeDosen1 === target || mk.kodeDosen2 === target,
      );
      if (affected.length > 0 && !force) {
        return {
          ok: false,
          requiresConfirm: true,
          affectedCount: affected.length,
        };
      }

      updateRawDosen((prev) => prev.filter((d) => d.kode !== target));
      if (affected.length > 0) {
        updateRawCourses((prev) =>
          prev.map((mk) => {
            if (mk.kodeDosen1 !== target && mk.kodeDosen2 !== target) {
              return mk;
            }
            const nextD1 = mk.kodeDosen1 === target ? null : mk.kodeDosen1;
            const nextD2 = mk.kodeDosen2 === target ? null : mk.kodeDosen2;
            return {
              ...mk,
              kodeDosen1: nextD1,
              kodeDosen2: nextD2,
              rawDosen1:
                nextD1 === null ? 'Dosen kosong (dihapus)' : mk.rawDosen1,
              statusAntrean:
                nextD1 === null ? 'pending_dosen' : mk.statusAntrean,
            };
          }),
        );
      }

      if (shouldSyncWithBackend()) {
        void apiRequest(
          `/api/v1/dosen/${encodeURIComponent(target)}?force=${force ? '1' : '0'}`,
          { method: 'DELETE' },
        ).catch(() => {});
      }

      return { ok: true, affectedCount: affected.length };
    },
    [updateRawCourses, updateRawDosen],
  );

  const importDosenRows = useCallback(
    (rows: ParsedDosenRow[]) => {
      const existingCodes = new Set(rawDosenRef.current.map((d) => d.kode));
      const added: RawDosenRecord[] = [];
      const duplicates: string[] = [];

      for (const row of rows) {
        const kode = normalizeKodeDosen(row.kode);
        const nama = row.nama.trim();
        if (!kode || !nama) continue;
        if (existingCodes.has(kode)) {
          duplicates.push(`${kode} (${nama})`);
          continue;
        }
        existingCodes.add(kode);
        added.push({
          kode,
          nama,
          status: row.status,
          ketersediaan: {
            kodeDosen: kode,
            hari: [...WORK_DAYS],
            startTime: '07:00',
            endTime: '18:00',
            isCustom: false,
          },
        });
      }

      if (added.length > 0) {
        const nextDosen = updateRawDosen((prev) => [...prev, ...added]);
        updateRawCourses((prev) =>
          resolvePendingCoursesWithDosen(nextDosen, prev),
        );
      }

      if (shouldSyncWithBackend()) {
        void apiRequest('/api/v1/dosen/impor', {
          method: 'POST',
          body: JSON.stringify({ rows }),
        }).catch(() => {});
      }

      return {
        importedCount: added.length,
        duplicateCount: duplicates.length,
        duplicates,
      };
    },
    [resolvePendingCoursesWithDosen, updateRawCourses, updateRawDosen],
  );

  const updateKetersediaanDosen = useCallback(
    (
      kodeDosen: string,
      input: {
        hari?: DayName[];
        startTime?: string;
        endTime?: string;
        jamPerHari?: Partial<Record<DayName, DailyTimeWindow>>;
        reset?: boolean;
      },
    ) => {
      const target = normalizeKodeDosen(kodeDosen);
      if (input.reset) {
        updateRawDosen((prev) =>
          prev.map((d) =>
            d.kode === target
              ? {
                  ...d,
                  ketersediaan: {
                    kodeDosen: target,
                    hari: [...WORK_DAYS],
                    startTime: '07:00',
                    endTime: '18:00',
                    isCustom: false,
                  },
                }
              : d,
          ),
        );
        if (shouldSyncWithBackend()) {
          void apiRequest(
            `/api/v1/dosen/${encodeURIComponent(target)}/ketersediaan`,
            {
              method: 'PUT',
              body: JSON.stringify({ reset: true }),
            },
          ).catch(() => {});
        }
        return { ok: true };
      }

      const rawHari = input.hari ?? [...WORK_DAYS];
      const hari = ALL_DAYS.filter((d) => rawHari.includes(d));
      if (hari.length === 0) {
        return {
          ok: false,
          error: 'Pilih minimal satu hari mengajar yang diizinkan.',
        };
      }

      const fallbackStart = input.startTime ?? '07:00';
      const fallbackEnd = input.endTime ?? '18:00';
      const jamPerHari: Partial<Record<DayName, DailyTimeWindow>> = {};
      let minStartMin = 24 * 60;
      let maxEndMin = 0;
      let summaryStart = fallbackStart;
      let summaryEnd = fallbackEnd;

      for (const day of hari) {
        const custom = input.jamPerHari?.[day];
        const dayStart = custom?.startTime || fallbackStart;
        const dayEnd = custom?.endTime || fallbackEnd;
        const sMin = timeToMinutes(dayStart);
        const eMin = timeToMinutes(dayEnd);
        if (sMin >= eMin) {
          return {
            ok: false,
            error: `Jam mulai mengajar hari ${day} harus lebih awal daripada jam selesai.`,
          };
        }
        jamPerHari[day] = { startTime: dayStart, endTime: dayEnd };
        if (sMin < minStartMin) {
          minStartMin = sMin;
          summaryStart = dayStart;
        }
        if (eMin > maxEndMin) {
          maxEndMin = eMin;
          summaryEnd = dayEnd;
        }
      }

      const isDefault =
        hari.length === WORK_DAYS.length &&
        WORK_DAYS.every((wd) => hari.includes(wd)) &&
        hari.every((wd) => {
          const dw = jamPerHari[wd];
          return dw?.startTime === '07:00' && dw?.endTime === '18:00';
        });

      updateRawDosen((prev) =>
        prev.map((d) =>
          d.kode === target
            ? {
                ...d,
                ketersediaan: {
                  kodeDosen: target,
                  hari,
                  startTime: summaryStart,
                  endTime: summaryEnd,
                  jamPerHari,
                  isCustom: !isDefault,
                },
              }
            : d,
        ),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest(
          `/api/v1/dosen/${encodeURIComponent(target)}/ketersediaan`,
          {
            method: 'PUT',
            body: JSON.stringify({
              hari,
              startTime: summaryStart,
              endTime: summaryEnd,
              jamPerHari,
            }),
          },
        ).catch(() => {});
      }

      return { ok: true };
    },
    [updateRawDosen],
  );

  const importCourseRows = useCallback(
    (rows: ParsedCourseRow[], fileName = 'Berkas_Kaprodi.xlsx') => {
      const currentCourses = rawCoursesRef.current;
      const currentDosen = rawDosenRef.current;
      let nextId =
        currentCourses.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const existingKeys = new Set(
        currentCourses.map((c) =>
          buildCourseUniqueKey(c.prodi, c.kode, c.nama, c.semester, c.kelas),
        ),
      );

      const nextDosenList = [...currentDosen];
      const usedDosenCodes = new Set(
        nextDosenList.map((d) => d.kode.toUpperCase()),
      );
      let dosenSeq = nextDosenList.length + 1;
      let autoRegisteredDosenCount = 0;

      function resolveOrAutoCreateDosen(
        rawNameOrCode: string,
        explicitCode?: string,
      ): string | null {
        const cleanCode = (explicitCode ?? '').trim().toUpperCase();
        const cleanName = rawNameOrCode.trim();
        if (
          (!cleanCode || cleanCode === '-') &&
          (!cleanName || cleanName === '-')
        ) {
          return null;
        }

        // 1. If explicit code is provided (from Kode Dosen 1 / Kode Dosen 2 column)
        if (cleanCode && cleanCode !== '-') {
          const existingByCode = nextDosenList.find(
            (d) => d.kode.toUpperCase() === cleanCode,
          );
          if (existingByCode) {
            // If existing lecturer only had a placeholder name equal to its code and now we have a full name, enrich it
            if (
              cleanName &&
              cleanName !== '-' &&
              existingByCode.nama.toUpperCase() === existingByCode.kode
            ) {
              existingByCode.nama = cleanName;
            }
            return existingByCode.kode;
          }

          const nama = cleanName && cleanName !== '-' ? cleanName : cleanCode;
          usedDosenCodes.add(cleanCode);
          autoRegisteredDosenCount++;
          nextDosenList.push({
            kode: cleanCode,
            nama,
            status: 'Dosen Tetap',
            ketersediaan: {
              kodeDosen: cleanCode,
              hari: [...WORK_DAYS],
              startTime: '07:00',
              endTime: '18:00',
              isCustom: false,
            },
          });
          return cleanCode;
        }

        // 2. Otherwise match by code or name from single cell (9-column backward compatibility)
        const matched = matchDosenByCodeOrName(cleanName, nextDosenList);
        if (matched) return matched.kode;

        const codePrefixMatch = /^([A-Z]{1,6}\d{1,5})\s*[-–:]\s*(.+)$/i.exec(
          cleanName,
        );
        let kode = codePrefixMatch?.[1]?.toUpperCase() ?? '';
        const nama = codePrefixMatch?.[2]?.trim() || cleanName;

        if (!kode || usedDosenCodes.has(kode)) {
          if (
            /^[A-Z]{2,6}\d{1,5}$/i.test(cleanName) &&
            !usedDosenCodes.has(cleanName.toUpperCase())
          ) {
            kode = cleanName.toUpperCase();
          } else {
            do {
              kode = `DSN${String(dosenSeq++).padStart(3, '0')}`;
            } while (usedDosenCodes.has(kode));
          }
        }

        usedDosenCodes.add(kode);
        autoRegisteredDosenCount++;
        nextDosenList.push({
          kode,
          nama,
          status: 'Dosen Tetap',
          ketersediaan: {
            kodeDosen: kode,
            hari: [...WORK_DAYS],
            startTime: '07:00',
            endTime: '18:00',
            isCustom: false,
          },
        });
        return kode;
      }

      const newRecords: RawCourseRecord[] = [];
      const usedTokens = new Set(
        currentCourses
          .map((c) => c.pjmkToken)
          .filter((t) => isValidPjmkToken(t)),
      );
      let acceptedCount = 0;
      const pendingDosenCount = 0;
      const rejectedReasons: string[] = [];

      for (const row of rows) {
        const prodi = normalizeProdi(row.prodi);
        const kode = row.kode.trim().toUpperCase();
        const nama = row.nama.trim();
        const sks = normalizeSks(row.sks);
        const semester = normalizeDecimalText(row.semester || '1');
        const kebutuhanRuang = normalizeKebutuhanRuang(row.kebutuhanRuang);

        if (!kode || !nama) {
          rejectedReasons.push(
            'Baris dilewati karena Kode atau Nama MK kosong.',
          );
          continue;
        }

        const kodeDosen1 =
          resolveOrAutoCreateDosen(row.dosen1, row.kodeDosen1) ??
          resolveOrAutoCreateDosen('Dosen Pengampu');
        const rawCode2 =
          row.dosen2 || row.kodeDosen2
            ? resolveOrAutoCreateDosen(row.dosen2, row.kodeDosen2)
            : null;
        const kodeDosen2 =
          rawCode2 && rawCode2 !== kodeDosen1 ? rawCode2 : null;

        const splitClasses = splitCombinedClasses(row.kelas);
        for (const kelas of splitClasses) {
          const uniqueKey = buildCourseUniqueKey(
            prodi,
            kode,
            nama,
            semester,
            kelas,
          );
          if (existingKeys.has(uniqueKey)) {
            rejectedReasons.push(
              `Duplikat MK: ${prodi} • ${kode} • Sem ${semester} • Kelas ${kelas}`,
            );
            continue;
          }
          existingKeys.add(uniqueKey);

          let parkedReason: string | null = null;
          if (kebutuhanRuang === 'Online') {
            parkedReason = 'Mata kuliah Online/Daring';
          } else if (sks === 0) {
            parkedReason = 'Mata kuliah 0 SKS';
          }

          const pjmkToken = generatePjmkToken(usedTokens);
          usedTokens.add(pjmkToken);
          const resolvedSourceFile = row.sourceFile || fileName;

          newRecords.push({
            id: nextId++,
            prodi,
            kode,
            nama,
            sks,
            semester,
            kelas,
            kodeDosen1,
            kodeDosen2,
            rawDosen1: null,
            rawDosen2: null,
            kebutuhanRuang,
            statusAntrean: 'ready',
            segments: [],
            parkedReason,
            sourceFile: resolvedSourceFile,
            pjmkToken,
          });

          acceptedCount++;
        }
      }

      const syncedDosen =
        autoRegisteredDosenCount > 0
          ? updateRawDosen(nextDosenList)
          : rawDosenRef.current;

      const syncedCourses =
        newRecords.length > 0
          ? updateRawCourses((prev) => [...prev, ...newRecords])
          : rawCoursesRef.current;

      if (newRecords.length > 0) {
        setUploadedFiles((prev) => [
          ...prev.filter((f) => f.fileName !== fileName),
          { fileName, courseCount: newRecords.length },
        ]);
      }

      if (autoRegisteredDosenCount > 0 || newRecords.length > 0) {
        syncSnapshotToBackend({
          dosen: syncedDosen,
          courses: syncedCourses,
          pengaturanWaktu: pengaturanWaktuRef.current,
        });
      }

      return {
        acceptedCount,
        autoRegisteredDosenCount,
        pendingDosenCount,
        rejectedCount: rejectedReasons.length,
        rejectedReasons,
      };
    },
    [syncSnapshotToBackend, updateRawCourses, updateRawDosen],
  );

  const addManualCourse = useCallback(
    (input: {
      prodi: string;
      kode: string;
      nama: string;
      sks: number;
      semester: string;
      kelas: string;
      kodeDosen1: string;
      kodeDosen2?: string | null;
      kebutuhanRuang: KebutuhanRuang;
    }) => {
      const prodi = normalizeProdi(input.prodi);
      const kode = input.kode.trim().toUpperCase();
      const nama = input.nama.trim();
      const sks = normalizeSks(input.sks);
      const semester = normalizeDecimalText(input.semester || '1');
      const kodeDosen1 = normalizeKodeDosen(input.kodeDosen1);
      const kodeDosen2 = input.kodeDosen2?.trim()
        ? normalizeKodeDosen(input.kodeDosen2)
        : null;

      if (!kode || !nama || !semester || !kodeDosen1) {
        return {
          ok: false,
          error: 'Semua field wajib (termasuk Dosen 1) harus diisi.',
          createdCount: 0,
        };
      }
      if (kodeDosen2 && kodeDosen1 === kodeDosen2) {
        return {
          ok: false,
          error: 'Dosen 1 dan Dosen 2 tidak boleh sama.',
          createdCount: 0,
        };
      }
      const currentDosen = rawDosenRef.current;
      const currentCourses = rawCoursesRef.current;
      if (!currentDosen.some((d) => d.kode === kodeDosen1)) {
        return {
          ok: false,
          error: `Kode dosen ${kodeDosen1} tidak ditemukan di Data Dosen.`,
          createdCount: 0,
        };
      }
      if (kodeDosen2 && !currentDosen.some((d) => d.kode === kodeDosen2)) {
        return {
          ok: false,
          error: `Kode dosen ${kodeDosen2} tidak ditemukan di Data Dosen.`,
          createdCount: 0,
        };
      }

      const splitClasses = splitCombinedClasses(input.kelas);
      let nextId =
        currentCourses.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const usedTokens = new Set(
        currentCourses
          .map((c) => c.pjmkToken)
          .filter((t) => isValidPjmkToken(t)),
      );
      const toAdd: RawCourseRecord[] = [];

      for (const kelas of splitClasses) {
        const dup = currentCourses.some(
          (c) =>
            c.prodi.toUpperCase() === prodi.toUpperCase() &&
            c.kode.toUpperCase() === kode &&
            c.semester === semester &&
            c.kelas.toUpperCase() === kelas.toUpperCase(),
        );
        if (dup) {
          return {
            ok: false,
            error: `Mata kuliah ${kode} (${prodi} Semester ${semester} Kelas ${kelas}) sudah ada di antrean.`,
            createdCount: 0,
          };
        }

        let parkedReason: string | null = null;
        if (input.kebutuhanRuang === 'Online') {
          parkedReason = 'Mata kuliah Online/Daring';
        } else if (sks === 0) {
          parkedReason = 'Mata kuliah 0 SKS';
        }

        const pjmkToken = generatePjmkToken(usedTokens);
        usedTokens.add(pjmkToken);

        toAdd.push({
          id: nextId++,
          prodi,
          kode,
          nama,
          sks,
          semester,
          kelas,
          kodeDosen1,
          kodeDosen2,
          rawDosen1: null,
          rawDosen2: null,
          kebutuhanRuang: input.kebutuhanRuang,
          statusAntrean: 'ready',
          segments: [],
          parkedReason,
          sourceFile: 'Input Manual',
          pjmkToken,
        });
      }

      const nextCourses = updateRawCourses((prev) => [...prev, ...toAdd]);
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
      return { ok: true, createdCount: toAdd.length };
    },
    [syncSnapshotToBackend, updateRawCourses],
  );

  const mapPendingCourseLecturers = useCallback(
    (
      courseId: number,
      input: { kodeDosen1: string; kodeDosen2?: string | null },
    ) => {
      const d1 = normalizeKodeDosen(input.kodeDosen1);
      const d2 = input.kodeDosen2?.trim()
        ? normalizeKodeDosen(input.kodeDosen2)
        : null;

      const currentDosen = rawDosenRef.current;
      if (!d1 || !currentDosen.some((d) => d.kode === d1)) {
        return { ok: false, error: 'Pilih Dosen 1 yang terdaftar.' };
      }
      if (d2 && d1 === d2) {
        return { ok: false, error: 'Dosen 1 dan Dosen 2 tidak boleh sama.' };
      }
      if (d2 && !currentDosen.some((d) => d.kode === d2)) {
        return { ok: false, error: 'Pilih Dosen 2 yang terdaftar.' };
      }

      const nextCourses = updateRawCourses((prev) =>
        prev.map((mk) =>
          mk.id === courseId
            ? {
                ...mk,
                kodeDosen1: d1,
                kodeDosen2: d2,
                rawDosen1: null,
                rawDosen2: null,
                statusAntrean: 'ready' as const,
              }
            : mk,
        ),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
      return { ok: true };
    },
    [syncSnapshotToBackend, updateRawCourses],
  );

  const autoRegisterAllPendingLecturers = useCallback(() => {
    const nextDosen = [...rawDosenRef.current];
    const usedCodes = new Set(nextDosen.map((d) => d.kode.toUpperCase()));
    let seq = nextDosen.length + 1;
    let registeredLecturersCount = 0;

    function ensureLecturerRegistered(rawText: string | null): string | null {
      const clean = (rawText ?? '').trim();
      if (!clean || clean === '-' || clean === 'Dosen 1 kosong') return null;

      const existing = matchDosenByCodeOrName(clean, nextDosen);
      if (existing) return existing.kode;

      // Check if rawText starts with a code like "DSN015 - Nama" or "D015 Nama"
      const codePrefixMatch = /^([A-Z]{1,6}\d{1,5})\s*[-–:]?\s*(.+)$/i.exec(
        clean,
      );
      let kode = codePrefixMatch?.[1]?.toUpperCase() ?? '';
      const nama = codePrefixMatch?.[2]?.trim() || clean;

      if (!kode || usedCodes.has(kode)) {
        do {
          kode = `DSN${String(seq++).padStart(3, '0')}`;
        } while (usedCodes.has(kode));
      }

      usedCodes.add(kode);
      registeredLecturersCount++;
      nextDosen.push({
        kode,
        nama,
        status: 'Dosen Tetap',
        ketersediaan: {
          kodeDosen: kode,
          hari: [...WORK_DAYS],
          startTime: '07:00',
          endTime: '18:00',
          isCustom: false,
        },
      });
      return kode;
    }

    let resolvedCoursesCount = 0;
    const syncedDosen = updateRawDosen(nextDosen);
    const nextCourses = updateRawCourses((prev) =>
      prev.map((mk) => {
        if (mk.statusAntrean !== 'pending_dosen') return mk;
        const kode1 =
          mk.kodeDosen1 ??
          ensureLecturerRegistered(mk.rawDosen1) ??
          nextDosen[0]?.kode ??
          null;
        const kode2 =
          mk.kodeDosen2 ??
          (mk.rawDosen2 ? ensureLecturerRegistered(mk.rawDosen2) : null);

        if (kode1) {
          resolvedCoursesCount++;
          return {
            ...mk,
            kodeDosen1: kode1,
            kodeDosen2: kode2 && kode2 !== kode1 ? kode2 : null,
            rawDosen1: null,
            rawDosen2: null,
            statusAntrean: 'ready' as const,
          };
        }
        return mk;
      }),
    );

    if (registeredLecturersCount > 0) {
      updateRawDosen(nextDosen);
    }

    syncSnapshotToBackend({
      dosen: registeredLecturersCount > 0 ? nextDosen : syncedDosen,
      courses: nextCourses,
      pengaturanWaktu: pengaturanWaktuRef.current,
    });

    return {
      registeredLecturersCount,
      resolvedCoursesCount,
    };
  }, [syncSnapshotToBackend, updateRawCourses, updateRawDosen]);

  const deleteCourse = useCallback(
    (courseId: number) => {
      const nextCourses = updateRawCourses((prev) =>
        prev.filter((c) => c.id !== courseId),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [syncSnapshotToBackend, updateRawCourses],
  );

  const clearAllCourses = useCallback(() => {
    updateRawCourses([]);
    setUploadedFiles([]);
    setLastAudit(null);
    syncSnapshotToBackend({
      dosen: rawDosenRef.current,
      courses: [],
      pengaturanWaktu: pengaturanWaktuRef.current,
      lastAudit: null,
    });
  }, [syncSnapshotToBackend, updateRawCourses]);

  const validatePlacementAgainstList = useCallback(
    (
      targetCourse: RawCourseRecord,
      candidateSegments: CandidateSegmentInput[],
      allCoursesList: RawCourseRecord[],
      strict: boolean,
      ignoreCourseIds?: number | number[],
    ): PlacementValidationResult => {
      const currentDosenMap = new Map(
        rawDosenRef.current.map((d) => [d.kode, d]),
      );
      return evaluatePlacementAgainstList(
        targetCourse,
        candidateSegments,
        allCoursesList,
        strict,
        currentDosenMap,
        roomsMap,
        pengaturanWaktuRef.current,
        ignoreCourseIds,
      );
    },
    [roomsMap],
  );

  const validatePlacement = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      ignoreCourseIds?: number | number[],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }
      return validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        ignoreCourseIds,
      );
    },
    [strictConflictValidation, validatePlacementAgainstList],
  );

  const pushUndo = useCallback(
    (description: string, snapshot: RawCourseRecord[]) => {
      setUndoStack((prev) => [
        ...prev.slice(-19),
        {
          description,
          coursesSnapshot: snapshot.map((c) => ({
            ...c,
            segments: c.segments.map((s) => ({ ...s })),
          })),
        },
      ]);
      setLastUndoMessage(description);
    },
    [],
  );

  const placeCourse = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      confirmSplit = false,
      displacedCourseIds: number[] = [],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }

      const check = validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        displacedCourseIds,
      );

      let finalSegments = candidateSegments;
      if (!check.valid) {
        if (
          check.requiresSplitConfirm &&
          confirmSplit &&
          check.splitValid &&
          check.splitProposal
        ) {
          finalSegments = check.splitProposal;
        } else {
          return check;
        }
      }

      const displacedSet = new Set(displacedCourseIds);
      pushUndo(
        `Memindahkan MK ${target.kode} (${target.kelas})`,
        currentCourses,
      );
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseId) {
            return {
              ...c,
              segments: finalSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
          }
          if (displacedSet.has(c.id)) {
            return {
              ...c,
              segments: [],
              parkedReason: `Digantikan oleh MK ${target.kode} (${target.kelas})`,
            };
          }
          return c;
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });

      return { valid: true, reason: null };
    },
    [
      pushUndo,
      strictConflictValidation,
      syncSnapshotToBackend,
      updateRawCourses,
      validatePlacementAgainstList,
    ],
  );

  const relocateAndPlace = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      relocateCourseId: number,
      relocateSegments: CandidateSegmentInput[],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      const relocateTarget = currentCourses.find(
        (c) => c.id === relocateCourseId,
      );
      if (!target || !relocateTarget) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }

      const checkPrimary = validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        [relocateCourseId],
      );
      if (!checkPrimary.valid) {
        return checkPrimary;
      }

      const simulatedList = currentCourses.map((c) =>
        c.id === courseId
          ? {
              ...c,
              segments: candidateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            }
          : c,
      );
      const checkRelocate = validatePlacementAgainstList(
        relocateTarget,
        relocateSegments,
        simulatedList,
        strictConflictValidation,
      );
      if (!checkRelocate.valid) {
        return checkRelocate;
      }

      pushUndo(
        `Relokasi MK ${relocateTarget.kode} & tempatkan MK ${target.kode}`,
        currentCourses,
      );
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseId) {
            return {
              ...c,
              segments: candidateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
          }
          if (c.id === relocateCourseId) {
            return {
              ...c,
              segments: relocateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
          }
          return c;
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });

      return { valid: true, reason: null };
    },
    [
      pushUndo,
      strictConflictValidation,
      syncSnapshotToBackend,
      updateRawCourses,
      validatePlacementAgainstList,
    ],
  );

  const parkCourse = useCallback(
    (courseId: number, reason = 'Diparkir manual oleh Admin') => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) return;
      pushUndo(`Memarkir MK ${target.kode} (${target.kelas})`, currentCourses);
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? {
                ...c,
                segments: [],
                parkedReason: reason,
              }
            : c,
        ),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [pushUndo, syncSnapshotToBackend, updateRawCourses],
  );

  const swapCourses = useCallback(
    (
      courseIdA: number,
      courseIdB: number,
    ): { valid: boolean; reason: string | null } => {
      const currentCourses = rawCoursesRef.current;
      const courseA = currentCourses.find((c) => c.id === courseIdA);
      const courseB = currentCourses.find((c) => c.id === courseIdB);
      if (!courseA || !courseB) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }
      if (courseA.segments.length > 1 || courseB.segments.length > 1) {
        return {
          valid: false,
          reason:
            'Swap dengan mata kuliah terpecah (di jam istirahat) tidak diizinkan.',
        };
      }
      const segA = courseA.segments[0];
      const segB = courseB.segments[0];
      if (!segA || !segB) {
        return {
          valid: false,
          reason:
            'Kedua mata kuliah harus berada di matriks ruangan untuk ditukar.',
        };
      }
      if (
        segA.pos === 0 ||
        segB.pos === 0 ||
        segA.includeBreak ||
        segB.includeBreak
      ) {
        return {
          valid: false,
          reason:
            'Swap langsung pada mata kuliah yang menabrak jam istirahat tidak diizinkan. Pindahkan salah satu kartu terlebih dahulu.',
        };
      }

      const nextForA: CandidateSegmentInput[] = [
        {
          day: segB.day,
          room: segB.room,
          pos: segB.pos,
          len: Math.max(1, courseA.sks),
        },
      ];
      const nextForB: CandidateSegmentInput[] = [
        {
          day: segA.day,
          room: segA.room,
          pos: segA.pos,
          len: Math.max(1, courseB.sks),
        },
      ];

      const checkA = validatePlacementAgainstList(
        courseA,
        nextForA,
        currentCourses,
        strictConflictValidation,
        courseB.id,
      );
      if (!checkA.valid) {
        return {
          valid: false,
          reason: `Swap ditolak untuk MK ${courseA.kode}: ${checkA.reason ?? 'Konflik jadwal.'}`,
        };
      }

      const checkB = validatePlacementAgainstList(
        courseB,
        nextForB,
        currentCourses,
        strictConflictValidation,
        courseA.id,
      );
      if (!checkB.valid) {
        return {
          valid: false,
          reason: `Swap ditolak untuk MK ${courseB.kode}: ${checkB.reason ?? 'Konflik jadwal.'}`,
        };
      }

      pushUndo(
        `Menukar jadwal MK ${courseA.kode} dengan ${courseB.kode}`,
        currentCourses,
      );

      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseA.id) {
            return { ...c, segments: nextForA, parkedReason: null };
          }
          if (c.id === courseB.id) {
            return { ...c, segments: nextForB, parkedReason: null };
          }
          return c;
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });

      return { valid: true, reason: null };
    },
    [
      pushUndo,
      strictConflictValidation,
      syncSnapshotToBackend,
      updateRawCourses,
      validatePlacementAgainstList,
    ],
  );

  const undoLastScheduleAction = useCallback((): boolean => {
    if (undoStack.length === 0) return false;
    const last = undoStack[undoStack.length - 1]!;
    setUndoStack((prev) => prev.slice(0, -1));
    const restored = updateRawCourses(last.coursesSnapshot);
    setLastUndoMessage(`Undo berhasil: ${last.description}`);
    syncSnapshotToBackend({
      dosen: rawDosenRef.current,
      courses: restored,
      pengaturanWaktu: pengaturanWaktuRef.current,
    });
    return true;
  }, [syncSnapshotToBackend, undoStack, updateRawCourses]);

  const setCourseActiveDosenMode = useCallback(
    (courseId: number, mode: ActiveDosenMode) => {
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id !== courseId) return c;
          const nextReason =
            mode !== 'both' &&
            c.segments.length === 0 &&
            c.parkedReason?.includes('Irisan hari/jam')
              ? 'Belum terjadwal'
              : c.parkedReason;
          return {
            ...c,
            activeDosenMode: mode,
            parkedReason: nextReason,
          };
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [syncSnapshotToBackend, updateRawCourses],
  );

  /**
   * PRD Section 6.4 (FR-G1..FR-G11):
   * Stage 1: Ruang Kelas Biasa -> Rooms 1..22
   * Stage 2: Laboratorium Praktikum -> Remaining slots in Rooms 1..22
   * Rooms 23..37 left empty. Online & 0 SKS parked. Never splits across break.
   * Soft constraints: daily SKS balancing per lecturer (target diff <= 2 SKS), matrix daily SKS balance, room variety per lecturer.
   */
  const generateSchedule = useCallback((): AuditReport => {
    const currentCourses = rawCoursesRef.current;
    const currentDosen = rawDosenRef.current;
    const currentSettings = pengaturanWaktuRef.current;
    const currentDosenMap = new Map(currentDosen.map((d) => [d.kode, d]));

    pushUndo('Menjalankan Generator Jadwal Otomatis', currentCourses);

    const readyList = currentCourses.filter((c) => c.statusAntrean === 'ready');

    const slotTimesByDay: Record<
      DayName,
      Record<number, { start: number; end: number }>
    > = {
      SENIN: {},
      SELASA: {},
      RABU: {},
      KAMIS: {},
      JUMAT: {},
    };

    for (const day of ALL_DAYS) {
      for (const s of buildDayTimeSlots(day, currentSettings)) {
        if (!s.isBreak && s.pos !== null) {
          slotTimesByDay[day][s.pos] = {
            start: timeToMinutes(s.startTime),
            end: timeToMinutes(s.endTime),
          };
        }
      }
    }

    const computeDayWindowsForCodes = (codes: string[]) => {
      let candidateDays: DayName[] = [...WORK_DAYS];
      codes.forEach((code, idx) => {
        const k = currentDosenMap.get(code)?.ketersediaan;
        const dDays = k?.hari ?? [...WORK_DAYS];
        if (idx === 0) {
          candidateDays = [...dDays];
        } else {
          candidateDays = candidateDays.filter((d) => dDays.includes(d));
        }
      });
      candidateDays = normalizeWorkDaysOrder(candidateDays);

      const dayWindows: Partial<
        Record<DayName, { start: number; end: number }>
      > = {};
      const validDays: DayName[] = [];

      for (const day of candidateDays) {
        let winStart = timeToMinutes('07:00');
        let winEnd = timeToMinutes('18:00');
        for (const code of codes) {
          const k = currentDosenMap.get(code)?.ketersediaan;
          const dw = getDosenDayTimeWindow(k, day);
          winStart = Math.max(winStart, timeToMinutes(dw.startTime));
          winEnd = Math.min(winEnd, timeToMinutes(dw.endTime));
        }
        if (winStart < winEnd) {
          dayWindows[day] = { start: winStart, end: winEnd };
          validDays.push(day);
        }
      }

      return { allowedDays: validDays, dayWindows };
    };

    const hasUsableSlotForSks = (
      sks: number,
      allowedDays: DayName[],
      dayWindows: Partial<Record<DayName, { start: number; end: number }>>,
    ): boolean => {
      for (const day of allowedDays) {
        const dayWin = dayWindows[day];
        if (!dayWin) continue;
        const morningMax = getMorningMaxPos(day, currentSettings);
        const maxAutoPos = getTotalPosForDay(day);
        for (let pos = 1; pos <= maxAutoPos; pos++) {
          const endPos = pos + sks - 1;
          if (pos <= morningMax && endPos > morningMax) continue;
          if (endPos > maxAutoPos) continue;
          const sTime = slotTimesByDay[day][pos]?.start ?? 0;
          const eTime = slotTimesByDay[day][endPos]?.end ?? 9999;
          if (sTime >= dayWin.start && eTime <= dayWin.end) {
            return true;
          }
        }
      }
      return false;
    };

    // Opsi B + Opsi 1: Auto-split non-intersecting 2-lecturer groups with N >= 2 classes:
    // ceil(N/2) -> 'dosen1', floor(N/2) -> 'dosen2'. N = 1 stays 'both' (parked).
    const resolvedModeByCourseId = new Map<number, ActiveDosenMode>();
    const nonIntersectingGroups = new Map<string, RawCourseRecord[]>();

    for (const mk of readyList) {
      const existingMode = mk.activeDosenMode ?? 'both';
      resolvedModeByCourseId.set(mk.id, existingMode);
      if (mk.kebutuhanRuang === 'Online' || mk.sks === 0) continue;
      if (
        existingMode !== 'both' ||
        !mk.kodeDosen1 ||
        !mk.kodeDosen2 ||
        mk.kodeDosen1 === mk.kodeDosen2
      ) {
        continue;
      }

      const pairWin = computeDayWindowsForCodes([mk.kodeDosen1, mk.kodeDosen2]);
      if (
        !hasUsableSlotForSks(mk.sks, pairWin.allowedDays, pairWin.dayWindows)
      ) {
        const d1Key = (
          currentDosenMap.get(mk.kodeDosen1)?.nama ?? mk.kodeDosen1
        )
          .trim()
          .toUpperCase();
        const d2Key = (
          currentDosenMap.get(mk.kodeDosen2)?.nama ?? mk.kodeDosen2
        )
          .trim()
          .toUpperCase();
        const groupKey = `${normalizeProdi(mk.prodi).toUpperCase()}|${mk.kode.trim().toUpperCase()}|${mk.nama.trim().toUpperCase()}|${mk.semester.trim().toUpperCase()}|${d1Key}|${d2Key}`;
        const bucket = nonIntersectingGroups.get(groupKey) ?? [];
        bucket.push(mk);
        nonIntersectingGroups.set(groupKey, bucket);
      }
    }

    for (const group of nonIntersectingGroups.values()) {
      if (group.length < 2) continue;
      const sorted = [...group].sort(
        (a, b) =>
          compareNaturalAscii(a.kelas, b.kelas) ||
          compareCoursesCanonically(a, b, currentDosenMap),
      );
      const firstHalf = Math.ceil(sorted.length / 2);
      sorted.forEach((mk, idx) => {
        resolvedModeByCourseId.set(
          mk.id,
          idx < firstHalf ? 'dosen1' : 'dosen2',
        );
      });
    }

    const getCourseEffectiveCodes = (mk: RawCourseRecord): string[] =>
      getEffectiveDosenCodes({
        kodeDosen1: mk.kodeDosen1,
        kodeDosen2: mk.kodeDosen2,
        activeDosenMode:
          resolvedModeByCourseId.get(mk.id) ?? mk.activeDosenMode ?? 'both',
      });

    const lecturerTotalSks: Record<string, number> = {};

    for (const mk of readyList) {
      if (mk.kebutuhanRuang === 'Online' || mk.sks === 0) continue;
      for (const code of getCourseEffectiveCodes(mk)) {
        lecturerTotalSks[code] = (lecturerTotalSks[code] ?? 0) + mk.sks;
      }
    }

    let onlineCount = 0;
    let zeroSksCount = 0;
    let overflowCount = 0;
    const stage1: RawCourseRecord[] = [];
    const stage2: RawCourseRecord[] = [];

    for (const mk of readyList) {
      if (mk.kebutuhanRuang === 'Online') {
        onlineCount++;
        continue;
      }
      if (mk.sks === 0) {
        zeroSksCount++;
        continue;
      }
      if (mk.kebutuhanRuang === 'Laboratorium Praktikum') {
        stage2.push(mk);
      } else {
        stage1.push(mk);
      }
    }

    const hasCustom = (mk: RawCourseRecord): number => {
      for (const code of getCourseEffectiveCodes(mk)) {
        if (currentDosenMap.get(code)?.ketersediaan.isCustom) return 1;
      }
      return 0;
    };

    const sorter = (a: RawCourseRecord, b: RawCourseRecord): number => {
      const cDiff = hasCustom(b) - hasCustom(a);
      if (cDiff !== 0) return cDiff;
      if (b.sks !== a.sks) return b.sks - a.sks;
      const aCodes = getCourseEffectiveCodes(a);
      const bCodes = getCourseEffectiveCodes(b);
      const aTot = aCodes.reduce(
        (sum, code) => sum + (lecturerTotalSks[code] ?? 0),
        0,
      );
      const bTot = bCodes.reduce(
        (sum, code) => sum + (lecturerTotalSks[code] ?? 0),
        0,
      );
      if (bTot !== aTot) return bTot - aTot;
      const aTeam = aCodes.length > 1 ? 1 : 0;
      const bTeam = bCodes.length > 1 ? 1 : 0;
      if (bTeam !== aTeam) return bTeam - aTeam;
      return compareCoursesCanonically(a, b, currentDosenMap);
    };

    stage1.sort(sorter);
    stage2.sort(sorter);

    const roomBusy = new Map<string, number>();
    const lecturerBusy = new Map<string, number>();
    const cohortBusy = new Map<string, number>();
    const courseById = new Map<number, RawCourseRecord>(
      readyList.map((c) => [c.id, c]),
    );
    const overflowCourses: RawCourseRecord[] = [];

    const lecturerDailySks: Record<string, Record<DayName, number>> = {};
    const lecturerSessionSks: Record<string, { pagi: number; siang: number }> =
      {};
    const lecturerRoomUses: Record<string, Record<number, number>> = {};
    const matrixDailySks: Record<DayName, number> = {
      SENIN: 0,
      SELASA: 0,
      RABU: 0,
      KAMIS: 0,
      JUMAT: 0,
    };
    const matrixSessionSks = { pagi: 0, siang: 0 };

    const placements = new Map<number, CandidateSegmentInput>();
    const parkedReasons = new Map<number, string>();

    for (const mk of readyList) {
      if (mk.kebutuhanRuang === 'Online') {
        parkedReasons.set(mk.id, 'Mata kuliah Online/Daring');
      } else if (mk.sks === 0) {
        parkedReasons.set(mk.id, 'Mata kuliah 0 SKS');
      }
    }

    const getCourseWindow = (mk: RawCourseRecord) => {
      const codes = getCourseEffectiveCodes(mk);
      const { allowedDays, dayWindows } = computeDayWindowsForCodes(codes);
      return { codes, allowedDays, dayWindows };
    };

    const getCourseTargetRooms = (mk: RawCourseRecord): number[] => {
      const normCourseProdi = normalizeProdi(mk.prodi).toUpperCase();
      const regularRooms = Array.from({ length: 22 }, (_, i) => i + 1);
      if (
        dedicatedLabRouting &&
        mk.kebutuhanRuang === 'Laboratorium Praktikum' &&
        normCourseProdi === 'RPL'
      ) {
        return [24, ...regularRooms];
      }
      if (
        dedicatedLabRouting &&
        mk.kebutuhanRuang === 'Laboratorium Praktikum' &&
        normCourseProdi === 'TEKNIK KOMPUTER'
      ) {
        return [27, 25, 35, ...regularRooms];
      }
      if (dedicatedLabRouting && normCourseProdi === 'PMM') {
        return [26, 35, ...regularRooms];
      }
      return regularRooms;
    };

    const commitPlacement = (
      mk: RawCourseRecord,
      cand: CandidateSegmentInput,
    ) => {
      const codes = getCourseEffectiveCodes(mk);
      const cohort = `${mk.prodi}|${mk.semester}|${mk.kelas}`;
      placements.set(mk.id, cand);
      for (let p = cand.pos; p < cand.pos + mk.sks; p++) {
        roomBusy.set(`${cand.day}|${cand.room}|${p}`, mk.id);
        cohortBusy.set(`${cohort}|${cand.day}|${p}`, mk.id);
        for (const code of codes) {
          lecturerBusy.set(`${code}|${cand.day}|${p}`, mk.id);
        }
      }
      const morningMax = getMorningMaxPos(cand.day, currentSettings);
      const chosenSession = cand.pos <= morningMax ? 'pagi' : 'siang';
      matrixDailySks[cand.day] += mk.sks;
      matrixSessionSks[chosenSession] += mk.sks;
      for (const code of codes) {
        lecturerDailySks[code] ??= {
          SENIN: 0,
          SELASA: 0,
          RABU: 0,
          KAMIS: 0,
          JUMAT: 0,
        };
        lecturerDailySks[code][cand.day] += mk.sks;
        lecturerSessionSks[code] ??= { pagi: 0, siang: 0 };
        lecturerSessionSks[code][chosenSession] += mk.sks;
        lecturerRoomUses[code] ??= {};
        lecturerRoomUses[code][cand.room] =
          (lecturerRoomUses[code][cand.room] ?? 0) + 1;
      }
    };

    const uncommitPlacement = (
      mk: RawCourseRecord,
      cand: CandidateSegmentInput,
    ) => {
      const codes = getCourseEffectiveCodes(mk);
      const cohort = `${mk.prodi}|${mk.semester}|${mk.kelas}`;
      placements.delete(mk.id);
      for (let p = cand.pos; p < cand.pos + mk.sks; p++) {
        roomBusy.delete(`${cand.day}|${cand.room}|${p}`);
        cohortBusy.delete(`${cohort}|${cand.day}|${p}`);
        for (const code of codes) {
          lecturerBusy.delete(`${code}|${cand.day}|${p}`);
        }
      }
      const morningMax = getMorningMaxPos(cand.day, currentSettings);
      const chosenSession = cand.pos <= morningMax ? 'pagi' : 'siang';
      matrixDailySks[cand.day] = Math.max(0, matrixDailySks[cand.day] - mk.sks);
      matrixSessionSks[chosenSession] = Math.max(
        0,
        matrixSessionSks[chosenSession] - mk.sks,
      );
      for (const code of codes) {
        if (lecturerDailySks[code]) {
          lecturerDailySks[code][cand.day] = Math.max(
            0,
            (lecturerDailySks[code][cand.day] ?? 0) - mk.sks,
          );
        }
        if (lecturerSessionSks[code]) {
          lecturerSessionSks[code][chosenSession] = Math.max(
            0,
            lecturerSessionSks[code][chosenSession] - mk.sks,
          );
        }
        if (lecturerRoomUses[code]) {
          const nextUse = (lecturerRoomUses[code][cand.room] ?? 1) - 1;
          if (nextUse <= 0) {
            delete lecturerRoomUses[code][cand.room];
          } else {
            lecturerRoomUses[code][cand.room] = nextUse;
          }
        }
      }
    };

    const findBestSlotForCourse = (
      mk: RawCourseRecord,
    ): CandidateSegmentInput | null => {
      const { codes, allowedDays, dayWindows } = getCourseWindow(mk);
      if (allowedDays.length === 0) return null;
      const cohort = `${mk.prodi}|${mk.semester}|${mk.kelas}`;
      const targetRooms = getCourseTargetRooms(mk);

      let bestCandidate: CandidateSegmentInput | null = null;
      let bestTuple: number[] | null = null;

      for (const day of allowedDays) {
        const dayWin = dayWindows[day];
        if (!dayWin) continue;
        const morningMax = getMorningMaxPos(day, currentSettings);
        const maxAutoPos = getTotalPosForDay(day);
        for (let pos = 1; pos <= maxAutoPos; pos++) {
          const endPos = pos + mk.sks - 1;
          if (pos <= morningMax && endPos > morningMax) continue;
          if (endPos > maxAutoPos) continue;

          const sTime = slotTimesByDay[day][pos]?.start ?? 0;
          const eTime = slotTimesByDay[day][endPos]?.end ?? 9999;
          if (sTime < dayWin.start || eTime > dayWin.end) continue;

          let conflict = false;
          for (let p = pos; p <= endPos; p++) {
            if (cohortBusy.has(`${cohort}|${day}|${p}`)) {
              conflict = true;
              break;
            }
            for (const code of codes) {
              if (lecturerBusy.has(`${code}|${day}|${p}`)) {
                conflict = true;
                break;
              }
            }
            if (conflict) break;
          }
          if (conflict) continue;

          for (let rIdx = 0; rIdx < targetRooms.length; rIdx++) {
            const room = targetRooms[rIdx]!;
            let roomTaken = false;
            for (let p = pos; p <= endPos; p++) {
              if (roomBusy.has(`${day}|${room}|${p}`)) {
                roomTaken = true;
                break;
              }
            }
            if (roomTaken) continue;

            const sessionKey = pos <= morningMax ? 'pagi' : 'siang';
            let lecDayLoad = 0;
            let lecSessionLoad = 0;
            for (const code of codes) {
              lecDayLoad = Math.max(
                lecDayLoad,
                lecturerDailySks[code]?.[day] ?? 0,
              );
              lecSessionLoad = Math.max(
                lecSessionLoad,
                lecturerSessionSks[code]?.[sessionKey] ?? 0,
              );
            }
            const matDayLoad = matrixDailySks[day] ?? 0;
            const matSessionLoad = matrixSessionSks[sessionKey];
            let roomUses = 0;
            for (const code of codes) {
              roomUses += lecturerRoomUses[code]?.[room] ?? 0;
            }

            const tuple = [
              lecDayLoad,
              lecSessionLoad,
              matDayLoad,
              matSessionLoad,
              roomUses,
              pos,
              rIdx,
            ];

            if (!bestTuple || compareTuple(tuple, bestTuple) < 0) {
              bestTuple = tuple;
              bestCandidate = { day, room, pos, len: mk.sks };
            }
          }
        }
      }

      return bestCandidate;
    };

    for (const mk of [...stage1, ...stage2]) {
      const { allowedDays } = getCourseWindow(mk);
      if (allowedDays.length === 0) {
        parkedReasons.set(
          mk.id,
          'Irisan hari/jam ketersediaan Dosen 1 dan Dosen 2 kosong. Klik kartu untuk memilih jadwal Dosen 1 atau Dosen 2.',
        );
        overflowCount++;
        continue;
      }

      const bestCandidate = findBestSlotForCourse(mk);
      if (!bestCandidate) {
        parkedReasons.set(
          mk.id,
          'Tidak mendapat slot ruang yang bebas bentrok pada jam dosen & kelompok mahasiswa.',
        );
        overflowCount++;
        overflowCourses.push(mk);
        continue;
      }

      commitPlacement(mk, bestCandidate);
    }

    // Pass 2: Auto-Relokasi (1-hop Swap/Repair) untuk MK yang sempat terpental ke overflow
    for (const mk of overflowCourses) {
      const { codes, allowedDays, dayWindows } = getCourseWindow(mk);
      if (allowedDays.length === 0) continue;
      const cohort = `${mk.prodi}|${mk.semester}|${mk.kelas}`;
      const targetRooms = getCourseTargetRooms(mk);

      let repaired = false;
      for (const day of allowedDays) {
        if (repaired) break;
        const dayWin = dayWindows[day];
        if (!dayWin) continue;
        const morningMax = getMorningMaxPos(day, currentSettings);
        const maxAutoPos = getTotalPosForDay(day);
        for (let pos = 1; pos <= maxAutoPos; pos++) {
          if (repaired) break;
          const endPos = pos + mk.sks - 1;
          if (pos <= morningMax && endPos > morningMax) continue;
          if (endPos > maxAutoPos) continue;

          const sTime = slotTimesByDay[day][pos]?.start ?? 0;
          const eTime = slotTimesByDay[day][endPos]?.end ?? 9999;
          if (sTime < dayWin.start || eTime > dayWin.end) continue;

          for (const room of targetRooms) {
            const blockerIds = new Set<number>();
            for (let p = pos; p <= endPos; p++) {
              const rOwner = roomBusy.get(`${day}|${room}|${p}`);
              if (rOwner !== undefined) blockerIds.add(rOwner);
              const cOwner = cohortBusy.get(`${cohort}|${day}|${p}`);
              if (cOwner !== undefined) blockerIds.add(cOwner);
              for (const code of codes) {
                const lOwner = lecturerBusy.get(`${code}|${day}|${p}`);
                if (lOwner !== undefined) blockerIds.add(lOwner);
              }
            }

            if (blockerIds.size !== 1) continue;
            const blockerId = Array.from(blockerIds)[0]!;
            const blockerCourse = courseById.get(blockerId);
            const blockerPlacement = placements.get(blockerId);
            if (!blockerCourse || !blockerPlacement) continue;

            // Temporarily displace blocker and place mk
            uncommitPlacement(blockerCourse, blockerPlacement);
            const candidateForMk: CandidateSegmentInput = {
              day,
              room,
              pos,
              len: mk.sks,
            };
            commitPlacement(mk, candidateForMk);

            const altForBlocker = findBestSlotForCourse(blockerCourse);
            if (altForBlocker) {
              commitPlacement(blockerCourse, altForBlocker);
              parkedReasons.delete(mk.id);
              overflowCount = Math.max(0, overflowCount - 1);
              repaired = true;
              break;
            }

            // Rollback if blocker cannot be relocated cleanly
            uncommitPlacement(mk, candidateForMk);
            commitPlacement(blockerCourse, blockerPlacement);
          }
        }
      }
    }

    const nextCourses = updateRawCourses((prev) =>
      prev.map((c) => {
        if (c.statusAntrean !== 'ready') return c;
        const nextMode =
          resolvedModeByCourseId.get(c.id) ?? c.activeDosenMode ?? 'both';
        const pl = placements.get(c.id);
        if (pl) {
          return {
            ...c,
            activeDosenMode: nextMode,
            segments: [pl],
            parkedReason: null,
          };
        }
        return {
          ...c,
          activeDosenMode: nextMode,
          segments: [],
          parkedReason: parkedReasons.get(c.id) ?? 'Belum terjadwal',
        };
      }),
    );

    const lecturerMetrics: LecturerAuditMetric[] = [];
    const balancingNotes: AuditReport['balancing_notes'] = [];
    let maxDailyDiff = 0;
    let singleRoomLecturersCount = 0;

    for (const [code, byDay] of Object.entries(lecturerDailySks)) {
      const d = currentDosenMap.get(code);
      const allowed = d?.ketersediaan.hari ?? [...WORK_DAYS];
      const allVals = allowed.map((day) => byDay[day] ?? 0);
      const activeVals = allVals.filter((v) => v > 0);

      const roomMap = lecturerRoomUses[code] ?? {};
      const totalClasses = Object.values(roomMap).reduce((a, b) => a + b, 0);
      const distinctRooms = Object.keys(roomMap).length;
      if (totalClasses >= 2 && distinctRooms === 1) {
        singleRoomLecturersCount++;
      }

      // Compare across active teaching days when lecturer teaches fewer classes than available days,
      // or across all allowed days if classes were stacked onto fewer days than available.
      const stackedWhenEmptyDayAvailable =
        totalClasses > activeVals.length && activeVals.length < allowed.length;
      const comparisonVals =
        stackedWhenEmptyDayAvailable || activeVals.length === 0
          ? allVals
          : activeVals;

      const maxSks =
        comparisonVals.length > 0 ? Math.max(...comparisonVals) : 0;
      const minSks =
        comparisonVals.length > 0 ? Math.min(...comparisonVals) : 0;
      const diff = maxSks - minSks;
      maxDailyDiff = Math.max(maxDailyDiff, diff);

      let catatan: string | null = null;
      // Only report a balancing warning when a lecturer has >= 2 classes and an actual imbalance (> 3 SKS or stacked days)
      if (totalClasses >= 2 && diff > 3) {
        catatan =
          allowed.length <= 1
            ? 'Dosen hanya mengizinkan 1 hari mengajar.'
            : 'Beban SKS menumpuk di hari tertentu karena keterbatasan slot bebas bentrok cohort.';
        balancingNotes.push({
          kodeDosen: code,
          namaDosen: d?.nama ?? code,
          selisihSksHarian: diff,
          alasan: catatan,
        });
      }

      lecturerMetrics.push({
        kodeDosen: code,
        namaDosen: d?.nama ?? code,
        maxDailySks: maxSks,
        minDailySks: minSks,
        selisihSksHarian: diff,
        totalKelasTerjadwal: totalClasses,
        jumlahRuangBerbeda: distinctRooms,
        catatan,
      });
    }

    const audit: AuditReport = {
      scheduled_count: placements.size,
      parked_count: onlineCount + zeroSksCount + overflowCount,
      parked_breakdown: {
        online: onlineCount,
        zero_sks: zeroSksCount,
        overflow: overflowCount,
      },
      conflicts_count: 0,
      max_daily_sks_diff: maxDailyDiff,
      single_room_lecturers_count: singleRoomLecturersCount,
      matrix_daily_sks: matrixDailySks,
      lecturer_metrics: lecturerMetrics,
      balancing_notes: balancingNotes,
      generated_at: new Date().toISOString(),
    };

    setLastAudit(audit);

    syncSnapshotToBackend({
      dosen: currentDosen,
      courses: nextCourses,
      pengaturanWaktu: currentSettings,
      lastAudit: audit,
    });

    return audit;
  }, [dedicatedLabRouting, pushUndo, syncSnapshotToBackend, updateRawCourses]);

  const updatePengaturanWaktu = useCallback(
    (next: Partial<PengaturanWaktu>) => {
      const merged: PengaturanWaktu = {
        ...pengaturanWaktuRef.current,
        ...next,
      };
      if (merged.durasiSks < 15 || merged.durasiSks > 120) {
        return {
          ok: false,
          error: 'Durasi per SKS harus berada di antara 15 sampai 120 menit.',
        };
      }
      if (merged.istirahatMulai && merged.istirahatSelesai) {
        const startMin = timeToMinutes(merged.mulaiPagi);
        const bStart = timeToMinutes(merged.istirahatMulai);
        const bEnd = timeToMinutes(merged.istirahatSelesai);
        if (bStart < startMin + merged.durasiSks) {
          return {
            ok: false,
            error:
              'Jam mulai istirahat harus memberi ruang minimal 1 SKS setelah jam mulai pagi.',
          };
        }
        if (bEnd <= bStart) {
          return {
            ok: false,
            error:
              'Jam selesai istirahat harus lebih akhir dari jam mulai istirahat.',
          };
        }
        const breakMins = bEnd - bStart;
        if (breakMins < 15 || breakMins > 240) {
          return {
            ok: false,
            error:
              'Durasi istirahat harus berada di antara 15 sampai 240 menit.',
          };
        }
        merged.istirahat = breakMins;
      } else if (merged.istirahat < 15 || merged.istirahat > 240) {
        return {
          ok: false,
          error: 'Durasi istirahat harus berada di antara 15 sampai 240 menit.',
        };
      }

      if (merged.istirahatMulaiJumat && merged.mulaiSiangJumat) {
        const fStart = timeToMinutes(merged.mulaiPagiJumat);
        const fbStart = timeToMinutes(merged.istirahatMulaiJumat);
        const fbEnd = timeToMinutes(merged.mulaiSiangJumat);
        if (fbStart < fStart + merged.durasiSks) {
          return {
            ok: false,
            error:
              'Jam mulai istirahat Jumat harus memberi ruang minimal 1 SKS setelah jam mulai pagi Jumat.',
          };
        }
        if (fbEnd <= fbStart || fbEnd - fbStart < 15 || fbEnd - fbStart > 240) {
          return {
            ok: false,
            error:
              'Rentang jam istirahat Jumat harus valid dengan durasi 15 sampai 240 menit.',
          };
        }
      }

      updatePengaturanWaktuState(merged);

      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: rawCoursesRef.current,
        pengaturanWaktu: merged,
      });

      return { ok: true };
    },
    [syncSnapshotToBackend, updatePengaturanWaktuState],
  );

  const value: JadwalStoreContextValue = {
    rooms,
    dosenList,
    courses,
    readyCourses,
    pendingDosenCourses,
    scheduledCourses,
    parkedCourses,
    temporaryChanges,
    roomLoans,
    pengaturanWaktu,
    lastAudit,
    uploadedFiles,
    strictConflictValidation,
    dedicatedLabRouting,
    canUndo: undoStack.length > 0,
    lastUndoMessage,
    setStrictConflictValidation,
    setDedicatedLabRouting,
    addDosen,
    updateDosen,
    deleteDosen,
    importDosenRows,
    updateKetersediaanDosen,
    importCourseRows,
    addManualCourse,
    mapPendingCourseLecturers,
    autoRegisterAllPendingLecturers,
    deleteCourse,
    clearAllCourses,
    generateSchedule,
    validatePlacement,
    placeCourse,
    relocateAndPlace,
    parkCourse,
    setCourseActiveDosenMode,
    swapCourses,
    undoLastScheduleAction,
    updatePengaturanWaktu,
    refreshFromBackend,
  };

  return (
    <JadwalStoreContext.Provider value={value}>
      {children}
    </JadwalStoreContext.Provider>
  );
}

function compareTuple(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) return (a[i] ?? 0) - (b[i] ?? 0);
  }
  return 0;
}

export function useOptionalJadwalStore(): JadwalStoreContextValue | null {
  return useContext(JadwalStoreContext);
}

export function useJadwalStore(): JadwalStoreContextValue {
  const ctx = useContext(JadwalStoreContext);
  if (!ctx) {
    throw new Error('useJadwalStore must be used inside a JadwalProvider');
  }
  return ctx;
}
