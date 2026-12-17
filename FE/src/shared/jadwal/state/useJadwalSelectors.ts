import { useMemo } from 'react';
import { DEFAULT_RUANGAN, KBK_ONLINE_ROOMS, type Dosen } from '../types';
import { hydrateCourse } from '../courseRecords';
import type { JadwalState } from './useJadwalState';

export function useJadwalSelectors(state: JadwalState) {
  const { rawDosen, rawCourses, pengaturanWaktu } = state;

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

  return {
    rooms,
    roomsMap,
    courses,
    readyCourses,
    pendingDosenCourses,
    scheduledCourses,
    parkedCourses,
    dosenList,
  };
}

export type JadwalSelectors = ReturnType<typeof useJadwalSelectors>;
