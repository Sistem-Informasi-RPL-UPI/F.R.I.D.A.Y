import { useMemo, useState } from 'react';
import {
  formatSemesterKelas,
  matchesProdiFilter,
  useJadwalCourses,
} from '../../../shared/jadwal';
import type { MatrixFilterState } from './useMatrixFilters';

export function useMatrixSearch(filters: MatrixFilterState) {
  const { readyCourses } = useJadwalCourses();
  const {
    dayFilter,
    setDayFilter,
    buildingFilter,
    setBuildingFilter,
    prodiFilter,
  } = filters;
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matchCursor, setMatchCursor] = useState(0);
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

  return {
    matrixSearch,
    setMatrixSearch,
    matchCursor,
    setMatchCursor,
    normalizedMatrixQuery,
    matrixMatchedCourses,
    matrixMatchedIds,
    jumpToMatrixMatch,
  };
}
export type MatrixSearch = ReturnType<typeof useMatrixSearch>;
