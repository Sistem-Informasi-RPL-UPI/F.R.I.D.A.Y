import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  ALL_DAYS,
  matchesProdiFilter,
  sortMatrixRooms,
  useJadwalCourses,
  useJadwalRooms,
  type DayName,
} from '../../../shared/jadwal';
import { type BuildingFilter } from '../types';

export function useMatrixFilters() {
  const { readyCourses, parkedCourses } = useJadwalCourses();
  const { rooms } = useJadwalRooms();
  const [searchParams] = useSearchParams();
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
  const [prodiFilter, setProdiFilter] = useState<string>('ALL');
  const [showFilterOptions, setShowFilterOptions] = useState(false);
  const matrixRooms = useMemo(() => sortMatrixRooms(rooms), [rooms]);

  const visibleRooms = useMemo(() => {
    if (buildingFilter === 'ALL') return matrixRooms;
    return matrixRooms.filter((r) => r.gedung === buildingFilter);
  }, [buildingFilter, matrixRooms]);

  const visibleDays = useMemo(() => {
    if (dayFilter === 'ALL') return ALL_DAYS;
    return [dayFilter];
  }, [dayFilter]);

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

  return {
    highlightedCourseId,
    dayFilter,
    setDayFilter,
    buildingFilter,
    setBuildingFilter,
    parkSearch,
    setParkSearch,
    prodiFilter,
    setProdiFilter,
    showFilterOptions,
    setShowFilterOptions,
    matrixRooms,
    visibleRooms,
    visibleDays,
    filteredParked,
    prodiScheduledCount,
  };
}
export type MatrixFilterState = ReturnType<typeof useMatrixFilters>;
