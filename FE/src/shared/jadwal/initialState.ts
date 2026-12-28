import type { PengaturanWaktu } from './types';
import type { RawCourseRecord, RawDosenRecord } from './courseRecords';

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

export function loadInitialState(): {
  dosen: RawDosenRecord[];
  courses: RawCourseRecord[];
  pengaturanWaktu: PengaturanWaktu;
} {
  return { dosen: [], courses: [], pengaturanWaktu: DEFAULT_SETTINGS };
}
