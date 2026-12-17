import {
  getSegmentTimeRange,
  type ActiveDosenMode,
  type CourseScheduleStatus,
  type DosenStatus,
  type JadwalSegmen,
  type KebutuhanRuang,
  type KetersediaanDosen,
  type MataKuliah,
  type PengaturanWaktu,
  type Ruangan,
} from './types';
import { type CandidateSegmentInput } from './placement';

export interface RawCourseRecord {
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

export interface RawDosenRecord {
  kode: string;
  nama: string;
  status: DosenStatus;
  ketersediaan: KetersediaanDosen;
}

export function hydrateCourse(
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
