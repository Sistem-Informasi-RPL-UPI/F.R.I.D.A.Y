import { type MataKuliah } from '../../../shared/jadwal';

import type { Dosen } from '../../../shared/jadwal';

export function getCourseStats(
  readyCourses: readonly MataKuliah[],
  dosenList: readonly Dosen[],
) {
  const totalMk = readyCourses.length;
  const totalSks = readyCourses.reduce((acc, c) => acc + c.sks, 0);
  const activeCodeSet = new Set<string>();
  for (const c of readyCourses) {
    if (c.kodeDosen1) activeCodeSet.add(c.kodeDosen1);
    if (c.kodeDosen2) activeCodeSet.add(c.kodeDosen2);
  }
  let customScheduleLecturers = 0;
  for (const code of activeCodeSet) {
    const d = dosenList.find((item) => item.kode === code);
    if (d?.ketersediaan.isCustom) customScheduleLecturers++;
  }
  const teamTeaching = readyCourses.filter((c) => Boolean(c.kodeDosen2)).length;

  return {
    totalMk,
    totalSks,
    dosenPengampu: activeCodeSet.size,
    customScheduleLecturers,
    teamTeaching,
  };
}
