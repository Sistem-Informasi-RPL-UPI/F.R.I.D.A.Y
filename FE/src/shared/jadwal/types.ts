export type DosenStatus = 'Dosen Tetap' | 'Dosen Luar';

export type DayName = 'SENIN' | 'SELASA' | 'RABU' | 'KAMIS' | 'JUMAT';

export const ALL_DAYS: readonly DayName[] = [
  'SENIN',
  'SELASA',
  'RABU',
  'KAMIS',
  'JUMAT',
] as const;

export const WORK_DAYS: readonly DayName[] = [
  'SENIN',
  'SELASA',
  'RABU',
  'KAMIS',
  'JUMAT',
] as const;

export type ProdiName =
  'PGSD' | 'PGPAUD' | 'Teknik Komputer' | 'RPL' | 'PMM' | 'MKDU';

export const PRODI_OPTIONS: readonly ProdiName[] = [
  'PGSD',
  'PGPAUD',
  'Teknik Komputer',
  'RPL',
  'PMM',
] as const;

export type KebutuhanRuang =
  'Ruang Kelas Biasa' | 'Laboratorium Praktikum' | 'Online';

export const KEBUTUHAN_RUANG_OPTIONS: readonly KebutuhanRuang[] = [
  'Ruang Kelas Biasa',
  'Laboratorium Praktikum',
  'Online',
] as const;

export interface DailyTimeWindow {
  startTime: string;
  endTime: string;
}

export interface KetersediaanDosen {
  kodeDosen: string;
  hari: DayName[];
  startTime: string;
  endTime: string;
  jamPerHari?: Partial<Record<DayName, DailyTimeWindow>>;
  isCustom: boolean;
}

export function getDosenDayTimeWindow(
  k: KetersediaanDosen | undefined,
  day: DayName,
): DailyTimeWindow {
  const custom = k?.jamPerHari?.[day];
  return {
    startTime: custom?.startTime || k?.startTime || '07:00',
    endTime: custom?.endTime || k?.endTime || '18:00',
  };
}

export interface DosenCourseSummary {
  id: number;
  kode: string;
  nama: string;
  prodi: string;
  semester: string;
  kelas: string;
  sks: number;
}

export interface Dosen {
  kode: string;
  nama: string;
  status: DosenStatus;
  jumlahMk: number;
  totalSks: number;
  mataKuliah: DosenCourseSummary[];
  ketersediaan: KetersediaanDosen;
}

export interface Ruangan {
  id: number;
  urutan: number;
  kode: string;
  label: string;
  gedung:
    | 'Gedung B'
    | 'Gedung E'
    | 'Smart Class & Lab'
    | 'Ruang Peminjaman'
    | 'KBK Malam Online';
}

export interface JadwalSegmen {
  id?: number;
  segmenKe: number;
  badgeLabel: string | null;
  day: DayName;
  room: number;
  roomKode: string;
  roomLabel: string;
  gedung: string;
  pos: number;
  len: number;
  includeBreak?: boolean;
  startTime: string;
  endTime: string;
  timeDisplay: string;
}

export type CourseScheduleStatus =
  'Terjadwal' | 'Diparkir' | 'Online' | 'Terpisah' | 'Dosen Belum Terdaftar';

export type ActiveDosenMode = 'both' | 'dosen1' | 'dosen2';

export function getEffectiveDosenCodes(course: {
  kodeDosen1: string | null;
  kodeDosen2: string | null;
  activeDosenMode?: ActiveDosenMode;
}): string[] {
  if (course.activeDosenMode === 'dosen1') {
    return course.kodeDosen1 ? [course.kodeDosen1] : [];
  }
  if (course.activeDosenMode === 'dosen2') {
    return course.kodeDosen2
      ? [course.kodeDosen2]
      : course.kodeDosen1
        ? [course.kodeDosen1]
        : [];
  }
  return [course.kodeDosen1, course.kodeDosen2].filter(Boolean) as string[];
}

export interface MataKuliah {
  id: number;
  prodi: string;
  kode: string;
  nama: string;
  sks: number;
  sksDisplay: string;
  semester: string;
  kelas: string;
  cohort: string;
  kodeDosen1: string | null;
  kodeDosen2: string | null;
  activeDosenMode?: ActiveDosenMode;
  rawDosen1: string | null;
  rawDosen2: string | null;
  dosen1: {
    kode: string;
    nama: string;
    status: DosenStatus;
    display: string;
  } | null;
  dosen2: {
    kode: string;
    nama: string;
    status: DosenStatus;
    display: string;
  } | null;
  kebutuhanRuang: KebutuhanRuang;
  statusAntrean: 'ready' | 'pending_dosen';
  status: CourseScheduleStatus;
  isSplit: boolean;
  segments: JadwalSegmen[];
  hariDisplay: string;
  timeDisplay: string;
  ruangDisplay: string;
  parkedReason: string | null;
  sourceFile: string | null;
  pjmkToken: string;
}

export type OverlayBookingKind =
  | 'temporary_approved'
  | 'pj_pending'
  | 'pj_permanent_pending'
  | 'org_pending'
  | 'org_approved';

export interface TemporaryScheduleOverlay {
  id: number;
  day: DayName;
  room: number;
  pos: number;
  len: number;
  includeBreak?: boolean;
  targetDate: string;
  courseCode: string;
  courseName: string;
  prodi: string;
  semester: string;
  kelas: string;
  lecturerName: string;
  requesterName: string;
  timeDisplay: string;
  roomKode: string;
  reason: string | null;
  bookingKind?: OverlayBookingKind;
  bookedBy?: string;
  statusLabel?: string;
  eventName?: string | null;
}

export interface RoomLoanOverlay {
  id: string;
  loanId: number;
  day: DayName;
  room: number;
  roomKode: string;
  pos: number;
  len: number;
  includeBreak?: boolean;
  bookingDate: string;
  eventName: string;
  organizationName: string;
  picName: string;
  status: string;
  timeDisplay: string;
}

export interface TimeSlotRow {
  pos: number | null;
  isBreak: boolean;
  startTime: string;
  endTime: string;
  label: string;
  session: 'pagi' | 'istirahat' | 'siang' | 'malam';
}

export interface PengaturanWaktu {
  durasiSks: number;
  mulaiPagi: string;
  istirahat: number;
  mulaiPagiJumat: string;
  mulaiSiangJumat: string;
  istirahatMulai?: string;
  istirahatSelesai?: string;
  istirahatMulaiJumat?: string;
}

export interface LecturerAuditMetric {
  kodeDosen: string;
  namaDosen: string;
  maxDailySks: number;
  minDailySks: number;
  selisihSksHarian: number;
  totalKelasTerjadwal: number;
  jumlahRuangBerbeda: number;
  catatan: string | null;
}

export interface AuditReport {
  scheduled_count: number;
  parked_count: number;
  parked_breakdown: {
    online: number;
    zero_sks: number;
    overflow: number;
  };
  conflicts_count: number;
  max_daily_sks_diff: number;
  single_room_lecturers_count: number;
  matrix_daily_sks: Record<DayName, number>;
  lecturer_metrics: LecturerAuditMetric[];
  balancing_notes: Array<{
    kodeDosen: string;
    namaDosen: string;
    selisihSksHarian: number;
    alasan: string;
  }>;
  generated_at: string;
}

export interface UploadedFileChip {
  fileName: string;
  courseCount: number;
}

export const MORNING_MAX_POS = 6;
export const TOTAL_POS = 12;
export const FRIDAY_TOTAL_POS = 11;

export const KBK_ROOM_MIN = 49;
export const KBK_ROOM_MAX = 53;
export const KBK_START_TIME = '19:00';
export const KBK_POS_START = 13;
export const KBK_POS_COUNT = 3;
export const KBK_POS_END = KBK_POS_START + KBK_POS_COUNT - 1;

export const KBK_ONLINE_ROOMS: readonly Ruangan[] = [
  {
    id: 49,
    urutan: 49,
    kode: 'KBK-OL-1',
    label: 'KBK Online 1',
    gedung: 'KBK Malam Online',
  },
  {
    id: 50,
    urutan: 50,
    kode: 'KBK-OL-2',
    label: 'KBK Online 2',
    gedung: 'KBK Malam Online',
  },
  {
    id: 51,
    urutan: 51,
    kode: 'KBK-OL-3',
    label: 'KBK Online 3',
    gedung: 'KBK Malam Online',
  },
  {
    id: 52,
    urutan: 52,
    kode: 'KBK-OL-4',
    label: 'KBK Online 4',
    gedung: 'KBK Malam Online',
  },
  {
    id: 53,
    urutan: 53,
    kode: 'KBK-OL-5',
    label: 'KBK Online 5',
    gedung: 'KBK Malam Online',
  },
] as const;

export function isKbkRoom(roomId: number): boolean {
  return roomId >= KBK_ROOM_MIN && roomId <= KBK_ROOM_MAX;
}

export function isKbkPos(pos: number): boolean {
  return pos >= KBK_POS_START && pos <= KBK_POS_END;
}

export function getTotalPosForDay(day: DayName): number {
  return day === 'JUMAT' ? FRIDAY_TOTAL_POS : TOTAL_POS;
}

/**
 * Exact 37 rooms from PRD Lampiran A and MAP JADWAL GANJIL 2023-2024_kosong.xlsx.
 */
export const DEFAULT_RUANGAN: readonly Ruangan[] = [
  {
    id: 1,
    urutan: 1,
    kode: 'B.02.002',
    label: 'Labkom Bahasa',
    gedung: 'Gedung B',
  },
  {
    id: 2,
    urutan: 2,
    kode: 'B.02.006',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 3,
    urutan: 3,
    kode: 'B.02.007',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 4,
    urutan: 4,
    kode: 'B.03.001',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 5,
    urutan: 5,
    kode: 'B.03.002',
    label: 'Smartclass',
    gedung: 'Gedung B',
  },
  {
    id: 6,
    urutan: 6,
    kode: 'B.03.006',
    label: 'Labkom Pendidikan',
    gedung: 'Gedung B',
  },
  {
    id: 7,
    urutan: 7,
    kode: 'B.03.007',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 8,
    urutan: 8,
    kode: 'B.04.001',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 9,
    urutan: 9,
    kode: 'B.04.002',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 10,
    urutan: 10,
    kode: 'B.04.006',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 11,
    urutan: 11,
    kode: 'B.05.000',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 12,
    urutan: 12,
    kode: 'B.05.001',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 13,
    urutan: 13,
    kode: 'B.05.002',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 14,
    urutan: 14,
    kode: 'B.05.005',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 15,
    urutan: 15,
    kode: 'B.05.006',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 16,
    urutan: 16,
    kode: 'B.05.007',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 17,
    urutan: 17,
    kode: 'B.05.008',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 18,
    urutan: 18,
    kode: 'B.05.009',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung B',
  },
  {
    id: 19,
    urutan: 19,
    kode: '20.4E.03.000',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung E',
  },
  {
    id: 20,
    urutan: 20,
    kode: '20.4E.03.001',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung E',
  },
  {
    id: 21,
    urutan: 21,
    kode: '20.4E.03.002',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung E',
  },
  {
    id: 22,
    urutan: 22,
    kode: '20.4E.03.003',
    label: 'Ruang Perkuliahan',
    gedung: 'Gedung E',
  },
  {
    id: 23,
    urutan: 23,
    kode: 'F1.001',
    label: 'SMART CLASS',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 24,
    urutan: 24,
    kode: '20.4E.02.005',
    label: 'Ruang Lab IMAC RPL',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 25,
    urutan: 25,
    kode: '20.4E.02.001',
    label: 'Ruang Lab PGSD',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 26,
    urutan: 26,
    kode: 'A3.006',
    label: 'LABKOM MULTIMEDIA',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 27,
    urutan: 27,
    kode: '20.4E.01.004',
    label: 'Ruang Lab Robotika',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 28,
    urutan: 28,
    kode: 'F1.003',
    label: 'LAB IPA',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 29,
    urutan: 29,
    kode: 'D1.001',
    label: 'LAB. IPS',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 30,
    urutan: 30,
    kode: 'D1.002',
    label: 'Ruang Kajian PGPAUD',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 31,
    urutan: 31,
    kode: 'D1.003',
    label: 'LAB. PGPAUD',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 32,
    urutan: 32,
    kode: 'D1.004',
    label: 'LAB. BAHASA',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 33,
    urutan: 33,
    kode: 'D1.005',
    label: 'LAB. Matematika',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 34,
    urutan: 34,
    kode: 'D1.006',
    label: 'R. Kuliah Lab. Matematika',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 35,
    urutan: 35,
    kode: 'A3.012',
    label: 'LAB. Inovasi Teknologi dan Media Digital',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 36,
    urutan: 36,
    kode: 'A3.011',
    label: 'LAB. Studio Foto',
    gedung: 'Smart Class & Lab',
  },
  {
    id: 37,
    urutan: 37,
    kode: 'A3.010',
    label: 'LAB. AUDIO',
    gedung: 'Smart Class & Lab',
  },
  // Ruang Peminjaman Mahasiswa/Organisasi (38–48; tidak diisi otomatis oleh Generate Jadwal)
  {
    id: 38,
    urutan: 38,
    kode: 'B.01.LOBBY',
    label: 'Lobby Gedung B',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 39,
    urutan: 39,
    kode: 'B.02.005',
    label: 'Lab RPL',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 40,
    urutan: 40,
    kode: 'B.03.000',
    label: 'Lab TEKKOM',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 41,
    urutan: 41,
    kode: 'B.03.005',
    label: 'Audio Visual',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 42,
    urutan: 42,
    kode: 'B.04.000',
    label: 'Ruang Perkuliahan',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 43,
    urutan: 43,
    kode: 'B.04.005',
    label: 'Ruang Perkuliahan',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 44,
    urutan: 44,
    kode: 'CBR 1.420.10.01.079',
    label: 'Ruang Perkuliahan 1-1.4',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 45,
    urutan: 45,
    kode: '20.4E.01.000',
    label: 'Ruang Aula Pertemuan',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 46,
    urutan: 46,
    kode: '20.4E.01.003',
    label: 'Ruang Lab TEKKOM',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 47,
    urutan: 47,
    kode: '20.4E.02.002',
    label: 'Ruang Teknologi Informasi & Komunikasi',
    gedung: 'Ruang Peminjaman',
  },
  {
    id: 48,
    urutan: 48,
    kode: '20.4E.02.006',
    label: 'Ruang Lab Komputer RPL',
    gedung: 'Ruang Peminjaman',
  },
] as const;

export function isHiddenMatrixRoom(room: Pick<Ruangan, 'kode'>): boolean {
  return /^CBR\b/i.test(room.kode.trim());
}

const MATRIX_BUILDING_ORDER: Record<string, number> = {
  B: 0,
  E: 1,
  A: 2,
  D: 3,
  F: 4,
};

export const RPL_LAB_ROOM_CODES = ['20.4E.02.005', '20.4E.02.006'] as const;

export function isLectureRoom(room: Ruangan): boolean {
  return (
    /^Ruang Perkuliahan(?: \d[\d.-]*)?$/i.test(room.label.trim()) &&
    room.kode.trim().toUpperCase() !== 'B.02.005' &&
    !isHiddenMatrixRoom(room) &&
    !isKbkRoom(room.id)
  );
}

function parseMatrixRoomSortKey(room: Ruangan): {
  groupRank: number;
  buildingRank: number;
  floor: number;
  num: number;
} {
  const code = room.kode.trim();
  const isRplLab = RPL_LAB_ROOM_CODES.some((lab) => lab === code.toUpperCase());
  const groupRank = isLectureRoom(room)
    ? 0
    : room.gedung === 'Ruang Peminjaman' && !isRplLab
      ? 2
      : 1;

  if (/^(?:lobby\s+b|b\.01\.lobby)$/i.test(code)) {
    return {
      groupRank,
      buildingRank: MATRIX_BUILDING_ORDER.B ?? 99,
      floor: 1,
      num: 0,
    };
  }

  const compactMatch = /^([A-Z])(\d+)\.(\d+)$/i.exec(code);
  if (compactMatch) {
    const building = compactMatch[1]!.toUpperCase();
    return {
      groupRank,
      buildingRank: MATRIX_BUILDING_ORDER[building] ?? 99,
      floor: Number(compactMatch[2]),
      num: Number(compactMatch[3]),
    };
  }

  const dottedMatch = /([A-Z])\.(\d+)\.(\d+)/i.exec(code);
  if (dottedMatch) {
    const building = dottedMatch[1]!.toUpperCase();
    return {
      groupRank,
      buildingRank: MATRIX_BUILDING_ORDER[building] ?? 99,
      floor: Number(dottedMatch[2]),
      num: Number(dottedMatch[3]),
    };
  }

  return {
    groupRank,
    buildingRank: 99,
    floor: 99,
    num: room.urutan,
  };
}

export function sortMatrixRooms(rooms: readonly Ruangan[]): Ruangan[] {
  return rooms
    .filter((r) => !isHiddenMatrixRoom(r) && !isKbkRoom(r.id))
    .slice()
    .sort((a, b) => {
      const ka = parseMatrixRoomSortKey(a);
      const kb = parseMatrixRoomSortKey(b);
      if (ka.groupRank !== kb.groupRank) return ka.groupRank - kb.groupRank;
      if (ka.buildingRank !== kb.buildingRank) {
        return ka.buildingRank - kb.buildingRank;
      }
      if (ka.floor !== kb.floor) return ka.floor - kb.floor;
      if (ka.num !== kb.num) return ka.num - kb.num;
      return a.kode.localeCompare(b.kode);
    })
    .map((room, idx) => ({
      ...room,
      urutan: idx + 1,
    }));
}

export function normalizeKodeDosen(raw: string): string {
  return raw.trim().toUpperCase();
}

export function normalizeDecimalText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  const match = /^(\d+)\.0+$/.exec(str);
  return match ? (match[1] ?? str) : str;
}

/**
 * FR-M5: SKS 0 sampai 6. Nilai 0, 0.0, kosong, atau teks non-angka dihitung 0 SKS (tanpa default 2).
 */
export function normalizeSks(raw: unknown): number {
  if (raw === null || raw === undefined) return 0;
  const str = String(raw).trim();
  if (str === '') return 0;
  const num = Number(str);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(6, Math.round(num)));
}

export function normalizeProdi(raw: string): string {
  const clean = raw.trim();
  const upper = clean.toUpperCase();
  if (upper === 'TEKKOM' || upper === 'TEKOM' || upper === 'TEKNIK KOMPUTER') {
    return 'Teknik Komputer';
  }
  if (upper === 'PMM' || upper === 'PENDIDIKAN MULTIMEDIA') {
    return 'PMM';
  }
  if (upper === 'PGSD') return 'PGSD';
  if (upper === 'PGPAUD') return 'PGPAUD';
  if (upper === 'RPL' || upper === 'REKAYASA PERANGKAT LUNAK') return 'RPL';
  if (upper === 'MKDU') return 'MKDU';
  return clean || 'RPL';
}

export function matchesProdiFilter(
  courseProdi: string,
  filterProdi: string,
): boolean {
  if (!filterProdi || filterProdi === 'ALL') return true;
  const normCourse = normalizeProdi(courseProdi).toUpperCase();
  const normFilter = normalizeProdi(filterProdi).toUpperCase();
  return normCourse === normFilter;
}

export function normalizeKebutuhanRuang(raw: string): KebutuhanRuang {
  const upper = raw.trim().toUpperCase();
  if (upper.includes('ONLINE') || upper.includes('DARING')) {
    return 'Online';
  }
  if (upper.includes('LAB') || upper.includes('PRAKTIKUM')) {
    return 'Laboratorium Praktikum';
  }
  return 'Ruang Kelas Biasa';
}

/**
 * FR-M7: Kelas gabungan (3A & B, 3A, 3B, 3A / 3B, A dan B, 1A + 1B) dipecah menjadi baris terpisah.
 */
export function splitCombinedClasses(rawKelas: unknown): string[] {
  const clean = normalizeDecimalText(rawKelas);
  if (!clean) return ['A'];

  const parts = clean
    .split(/\s*(?:&|,|\/|\+|\bdan\b)\s*/i)
    .map((p) => normalizeDecimalText(p).trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    return [clean.toUpperCase()];
  }

  const firstMatch = /^(\d+)[A-Za-z]+$/.exec(parts[0] ?? '');
  const prefix = firstMatch?.[1] ?? '';

  const results: string[] = [];
  for (const part of parts) {
    let token = part.toUpperCase();
    if (prefix && /^[A-Z]+$/.test(token)) {
      token = `${prefix}${token}`;
    }
    if (token && !results.includes(token)) {
      results.push(token);
    }
  }

  return results.length > 0 ? results : [clean.toUpperCase()];
}

export function compactName(value: string): string {
  return value.trim().replace(/\s+/g, '').toLowerCase();
}

/**
 * FR-M8: Isi sel Dosen 1 dan Dosen 2 (kode atau nama) dicocokkan ke data dosen:
 * kode lebih dulu, lalu nama (tanpa beda huruf besar/kecil dan spasi).
 */
export function matchDosenByCodeOrName(
  raw: string | null | undefined,
  dosenList: readonly { kode: string; nama: string }[],
): { kode: string; nama: string } | null {
  const val = (raw ?? '').trim();
  if (!val || val === '-') return null;

  const upper = val.toUpperCase();
  for (const d of dosenList) {
    if (d.kode.trim().toUpperCase() === upper) {
      return d;
    }
  }

  const targetCompact = compactName(val);
  for (const d of dosenList) {
    if (compactName(d.nama) === targetCompact) {
      return d;
    }
  }

  return null;
}

export function timeToMinutes(hhmm: string): number {
  const clean = hhmm.trim().replace('.', ':');
  const [hStr, mStr] = clean.split(':');
  const h = Number(hStr ?? 7);
  const m = Number(mStr ?? 0);
  return (Number.isFinite(h) ? h : 7) * 60 + (Number.isFinite(m) ? m : 0);
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getMorningMaxPos(
  day: DayName,
  settings: PengaturanWaktu,
): number {
  const durasi = Math.max(15, Math.min(120, Math.round(settings.durasiSks)));
  const isFriday = day === 'JUMAT';
  const rawBreakStart = isFriday
    ? settings.istirahatMulaiJumat
    : settings.istirahatMulai;
  if (!rawBreakStart) {
    return MORNING_MAX_POS;
  }
  const morningStart = timeToMinutes(
    isFriday ? settings.mulaiPagiJumat : settings.mulaiPagi,
  );
  const breakStartMin = timeToMinutes(rawBreakStart);
  const span = breakStartMin - morningStart;
  return Math.max(
    1,
    Math.min(getTotalPosForDay(day) - 1, Math.floor(span / durasi)),
  );
}

export function buildDayTimeSlots(
  day: DayName,
  settings: PengaturanWaktu,
): TimeSlotRow[] {
  const durasi = Math.max(15, Math.min(120, Math.round(settings.durasiSks)));
  const isFriday = day === 'JUMAT';
  const morningStart = timeToMinutes(
    isFriday ? settings.mulaiPagiJumat : settings.mulaiPagi,
  );
  const morningMax = getMorningMaxPos(day, settings);
  const totalPos = getTotalPosForDay(day);

  const slots: TimeSlotRow[] = [];
  let cursor = morningStart;

  for (let pos = 1; pos <= morningMax; pos++) {
    const startTime = minutesToTime(cursor);
    const endTime = minutesToTime(cursor + durasi);
    slots.push({
      pos,
      isBreak: false,
      startTime,
      endTime,
      label: `${startTime} - ${endTime}`,
      session: 'pagi',
    });
    cursor += durasi;
  }

  let breakStartMin: number;
  let breakEndMin: number;
  if (isFriday) {
    breakStartMin = settings.istirahatMulaiJumat
      ? Math.max(cursor, timeToMinutes(settings.istirahatMulaiJumat))
      : cursor;
    breakEndMin = Math.max(
      breakStartMin,
      timeToMinutes(settings.mulaiSiangJumat),
    );
  } else {
    breakStartMin = settings.istirahatMulai
      ? Math.max(cursor, timeToMinutes(settings.istirahatMulai))
      : cursor;
    breakEndMin = settings.istirahatSelesai
      ? Math.max(breakStartMin, timeToMinutes(settings.istirahatSelesai))
      : breakStartMin + Math.max(15, Math.round(settings.istirahat));
  }

  const breakStart = minutesToTime(breakStartMin);
  const breakEnd = minutesToTime(breakEndMin);
  slots.push({
    pos: null,
    isBreak: true,
    startTime: breakStart,
    endTime: breakEnd,
    label: `${breakStart} - ${breakEnd}`,
    session: 'istirahat',
  });

  cursor = breakEndMin;
  for (let pos = morningMax + 1; pos <= totalPos; pos++) {
    const startTime = minutesToTime(cursor);
    const endTime = minutesToTime(cursor + durasi);
    slots.push({
      pos,
      isBreak: false,
      startTime,
      endTime,
      label: `${startTime} - ${endTime}`,
      session: 'siang',
    });
    cursor += durasi;
  }

  return slots;
}

export function buildKbkNightTimeSlots(
  settings: PengaturanWaktu,
): TimeSlotRow[] {
  const durasi = Math.max(15, Math.min(120, Math.round(settings.durasiSks)));
  const slots: TimeSlotRow[] = [];
  let cursor = timeToMinutes(KBK_START_TIME);

  for (let i = 0; i < KBK_POS_COUNT; i++) {
    const pos = KBK_POS_START + i;
    const startTime = minutesToTime(cursor);
    const endTime = minutesToTime(cursor + durasi);
    slots.push({
      pos,
      isBreak: false,
      startTime,
      endTime,
      label: `${startTime} - ${endTime}`,
      session: 'malam',
    });
    cursor += durasi;
  }

  return slots;
}

export interface SegmentVisualSpan {
  slots: TimeSlotRow[];
  morningMax: number;
  startIdx: number;
  endIdx: number;
  valid: boolean;
  occupiedSlots: TimeSlotRow[];
}

export function getSegmentVisualSpan(
  day: DayName,
  pos: number,
  len: number,
  includeBreak: boolean,
  settings: PengaturanWaktu,
): SegmentVisualSpan {
  const night = isKbkPos(pos);
  const slots = night
    ? buildKbkNightTimeSlots(settings)
    : buildDayTimeSlots(day, settings);
  const morningMax = night ? -1 : getMorningMaxPos(day, settings);
  const bounds = getSegmentBounds(
    pos,
    len,
    includeBreak,
    morningMax,
    slots.length,
  );
  return {
    slots,
    morningMax,
    ...bounds,
    occupiedSlots: bounds.valid
      ? slots.slice(bounds.startIdx, bounds.endIdx + 1)
      : [],
  };
}

// Segments in the same day and session share the same timeline.
export function getSegmentBounds(
  pos: number,
  len: number,
  includeBreak: boolean,
  morningMax: number,
  slotCount: number,
) {
  const safeLen = Math.max(1, len);
  if (isKbkPos(pos)) {
    const startIdx = pos - KBK_POS_START;
    const endIdx = startIdx + safeLen - 1;
    const valid = startIdx >= 0 && len >= 1 && endIdx < slotCount;
    return { startIdx, endIdx, valid };
  }

  const totalPos = slotCount - 1; // One row is reserved for the break.

  let startIdx = -1;
  if (pos === 0) {
    startIdx = morningMax;
  } else if (pos >= 1 && pos <= morningMax) {
    startIdx = pos - 1;
  } else if (pos > morningMax && pos <= totalPos) {
    startIdx = pos;
  }

  const endIdx = startIdx >= 0 ? startIdx + safeLen - 1 : -1;
  const touchesBreak = startIdx <= morningMax && endIdx >= morningMax;
  const inBounds = startIdx >= 0 && len >= 1 && endIdx < slotCount;
  const valid = inBounds && (includeBreak || !touchesBreak);
  return { startIdx, endIdx, valid };
}

export function getSegmentTimeRange(
  day: DayName,
  pos: number,
  len: number,
  settings: PengaturanWaktu,
  includeBreak = false,
): { startTime: string; endTime: string; label: string } {
  if (isKbkPos(pos)) {
    const span = getSegmentVisualSpan(day, pos, len, false, settings);
    if (span.startIdx >= 0 && span.startIdx < span.slots.length) {
      const first = span.slots[span.startIdx];
      const last =
        span.slots[Math.min(span.slots.length - 1, span.endIdx)] ?? first;
      const startTime = first?.startTime ?? KBK_START_TIME;
      const endTime = last?.endTime ?? '21:30';
      return {
        startTime,
        endTime,
        label: `${startTime} - ${endTime}`,
      };
    }
  }

  if (includeBreak || pos === 0) {
    const span = getSegmentVisualSpan(day, pos, len, true, settings);
    if (span.startIdx >= 0 && span.startIdx < span.slots.length) {
      const first = span.slots[span.startIdx];
      const last =
        span.slots[Math.min(span.slots.length - 1, span.endIdx)] ?? first;
      const startTime = first?.startTime ?? '07:00';
      const endTime = last?.endTime ?? '08:40';
      return {
        startTime,
        endTime,
        label: `${startTime} - ${endTime}`,
      };
    }
  }

  const slots = buildDayTimeSlots(day, settings).filter((s) => !s.isBreak);
  const first = slots.find((s) => s.pos === pos);
  const lastPos = pos + Math.max(1, len) - 1;
  const last = slots.find((s) => s.pos === lastPos) ?? first;
  const startTime = first?.startTime ?? '07:00';
  const endTime = last?.endTime ?? '08:40';
  return {
    startTime,
    endTime,
    label: `${startTime} - ${endTime}`,
  };
}

export function formatSegmentPosLabel(
  day: DayName,
  pos: number,
  len: number,
  includeBreak: boolean,
  settings: PengaturanWaktu,
): string {
  if (isKbkPos(pos)) {
    const firstM = pos - KBK_POS_START + 1;
    const lastM = Math.min(KBK_POS_COUNT, firstM + Math.max(1, len) - 1);
    return firstM === lastM ? `Malam M${firstM}` : `Malam M${firstM}–M${lastM}`;
  }

  const span = getSegmentVisualSpan(day, pos, len, includeBreak, settings);
  if (!span.valid || span.occupiedSlots.length === 0) {
    if (pos === 0) return 'Istirahat (1 SKS)';
    return len > 1 ? `Pos ${pos}–${pos + len - 1}` : `Pos ${pos}`;
  }

  const morningPos = span.occupiedSlots
    .filter((s) => !s.isBreak && s.pos !== null && s.pos <= span.morningMax)
    .map((s) => s.pos as number);
  const hasBreak = span.occupiedSlots.some((s) => s.isBreak);
  const afternoonPos = span.occupiedSlots
    .filter((s) => !s.isBreak && s.pos !== null && s.pos > span.morningMax)
    .map((s) => s.pos as number);

  const parts: string[] = [];
  if (morningPos.length > 0) {
    const first = morningPos[0]!;
    const last = morningPos[morningPos.length - 1]!;
    parts.push(first === last ? `Pos ${first}` : `Pos ${first}–${last}`);
  }
  if (hasBreak) {
    parts.push('Istirahat (1 SKS)');
  }
  if (afternoonPos.length > 0) {
    const first = afternoonPos[0]!;
    const last = afternoonPos[afternoonPos.length - 1]!;
    parts.push(first === last ? `Pos ${first}` : `Pos ${first}–${last}`);
  }
  return parts.join(' + ');
}

export function formatSemesterKelas(semester: string, kelas: string): string {
  const s = normalizeDecimalText(semester).trim();
  const k = normalizeDecimalText(kelas).trim().toUpperCase();
  if (!s) return k;
  if (!k) return s;
  if (k.startsWith(s) && k.length > s.length) {
    return k;
  }
  return `${s}${k}`;
}

export function getProdiCardClass(prodi: string): string {
  const norm = normalizeProdi(prodi).toUpperCase();
  if (norm === 'PGSD') return 'ds-course-card--pgsd';
  if (norm === 'PGPAUD') return 'ds-course-card--pgpaud';
  if (norm === 'PMM') return 'ds-course-card--pmm';
  if (norm === 'TEKNIK KOMPUTER') return 'ds-course-card--tekkom';
  if (norm === 'MKDU') return 'ds-course-card--mkdu';
  return 'ds-course-card--rpl';
}

export const PJMK_TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PJMK_TOKEN_LENGTH = 8;

export function isValidPjmkToken(token: string | undefined | null): boolean {
  return typeof token === 'string' && /^[A-HJ-NP-Z2-9]{8}$/.test(token);
}

/**
 * Menghasilkan token unik 8 karakter uppercase tanpa karakter ambigu (0/O/1/I)
 * untuk klaim akun Penanggung Jawab Mata Kuliah (PJMK).
 */
export function generatePjmkToken(
  existingTokens?: ReadonlySet<string>,
): string {
  const alphabetLen = PJMK_TOKEN_ALPHABET.length;
  for (;;) {
    let token = '';
    if (
      typeof globalThis.crypto !== 'undefined' &&
      typeof globalThis.crypto.getRandomValues === 'function'
    ) {
      const randomBytes = new Uint8Array(PJMK_TOKEN_LENGTH);
      globalThis.crypto.getRandomValues(randomBytes);
      for (let i = 0; i < PJMK_TOKEN_LENGTH; i++) {
        token += PJMK_TOKEN_ALPHABET[(randomBytes[i] ?? 0) % alphabetLen]!;
      }
    } else {
      for (let i = 0; i < PJMK_TOKEN_LENGTH; i++) {
        token +=
          PJMK_TOKEN_ALPHABET[Math.floor(Math.random() * alphabetLen)] ?? 'A';
      }
    }
    if (!existingTokens || !existingTokens.has(token)) {
      return token;
    }
  }
}
