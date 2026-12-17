import { normalizeProdi, WORK_DAYS, type DayName } from './types';
import { type RawCourseRecord, type RawDosenRecord } from './courseRecords';

export function buildCourseUniqueKey(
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

export function compareNaturalAscii(a: string, b: string): number {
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

export function normalizeWorkDaysOrder(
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

export function compareCoursesCanonically(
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
