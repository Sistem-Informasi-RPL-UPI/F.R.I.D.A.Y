import {
  generatePjmkToken,
  getSegmentVisualSpan,
  isValidPjmkToken,
  matchDosenByCodeOrName,
  WORK_DAYS,
  type PengaturanWaktu,
} from './types';
import { type RawCourseRecord, type RawDosenRecord } from './courseRecords';

export const STORAGE_KEY = 'friday_jadwal_v1_3_state';

export const DEFAULT_SETTINGS: PengaturanWaktu = {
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

export function loadInitialState(): {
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
