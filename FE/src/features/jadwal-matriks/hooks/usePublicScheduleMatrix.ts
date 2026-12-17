import { useMemo } from 'react';
import {
  ALL_DAYS,
  buildKbkNightTimeSlots,
  getSegmentVisualSpan,
  isKbkPos,
  isKbkRoom,
  matchesProdiFilter,
  sortMatrixRooms,
  type DayName,
  type MataKuliah,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type Ruangan,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';
import { matrixSlotKey } from '../utils/matrixFormatting';
import { useMatrixOverlay } from '../hooks/useMatrixOverlay';
import type { BuildingFilter, OccupiedSlot } from '../types';

export function usePublicScheduleMatrix({
  rooms,
  pengaturanWaktu,
  scheduledCourses,
  temporaryChanges,
  roomLoans,
  dayFilter,
  buildingFilter,
  prodiFilter,
  searchQuery,
}: {
  rooms: readonly Ruangan[];
  pengaturanWaktu: PengaturanWaktu;
  scheduledCourses: MataKuliah[];
  temporaryChanges: TemporaryScheduleOverlay[];
  roomLoans: RoomLoanOverlay[];
  dayFilter: 'ALL' | DayName;
  buildingFilter: BuildingFilter;
  prodiFilter: string;
  searchQuery: string;
}) {
  const visibleDays = useMemo<DayName[]>(
    () => (dayFilter === 'ALL' ? [...ALL_DAYS] : [dayFilter]),
    [dayFilter],
  );

  const regularRooms = useMemo(() => sortMatrixRooms(rooms), [rooms]);

  const visibleRooms = useMemo(() => {
    if (buildingFilter === 'ALL') return regularRooms;
    return regularRooms.filter((r) => r.gedung === buildingFilter);
  }, [buildingFilter, regularRooms]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchedCourseIds = useMemo(() => {
    if (!normalizedQuery) return new Set<number>();
    const ids = new Set<number>();
    for (const course of scheduledCourses) {
      const haystack = [
        course.kode,
        course.nama,
        course.prodi,
        course.semester,
        course.kelas,
        course.dosen1?.nama ?? '',
        course.dosen2?.nama ?? '',
        course.ruangDisplay ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (haystack.includes(normalizedQuery)) {
        ids.add(course.id);
      }
    }
    return ids;
  }, [normalizedQuery, scheduledCourses]);

  const prodiScheduledCount = useMemo(() => {
    if (prodiFilter === 'ALL') return scheduledCourses.length;
    return scheduledCourses.filter((c) =>
      matchesProdiFilter(c.prodi, prodiFilter),
    ).length;
  }, [prodiFilter, scheduledCourses]);

  const slotOccupancy = useMemo(() => {
    const map = new Map<string, OccupiedSlot>();
    for (const course of scheduledCourses) {
      for (const seg of course.segments) {
        if (isKbkPos(seg.pos) || isKbkRoom(seg.room)) continue;
        const span = getSegmentVisualSpan(
          seg.day,
          seg.pos,
          seg.len,
          Boolean(seg.includeBreak),
          pengaturanWaktu,
        );
        span.occupiedSlots.forEach((slotRow, idx) => {
          const posKey = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
          const key = matrixSlotKey(seg.day, seg.room, posKey);
          map.set(key, {
            course,
            segment: seg,
            isStart: idx === 0,
          });
        });
      }
    }
    return map;
  }, [pengaturanWaktu, scheduledCourses]);

  const kbkSlotOccupancy = useMemo(() => {
    const map = new Map<string, OccupiedSlot>();
    for (const course of scheduledCourses) {
      for (const seg of course.segments) {
        if (!isKbkPos(seg.pos) && !isKbkRoom(seg.room)) continue;
        for (let offset = 0; offset < seg.len; offset++) {
          const p = seg.pos + offset;
          const key = `${seg.day}|${seg.room}|${p}`;
          map.set(key, {
            course,
            segment: seg,
            isStart: offset === 0,
          });
        }
      }
    }
    return map;
  }, [scheduledCourses]);

  const kbkScheduledCount = useMemo(() => {
    const ids = new Set<number>();
    for (const occ of kbkSlotOccupancy.values()) {
      ids.add(occ.course.id);
    }
    return ids.size;
  }, [kbkSlotOccupancy]);

  const kbkNightSlots = useMemo(
    () => buildKbkNightTimeSlots(pengaturanWaktu),
    [pengaturanWaktu],
  );

  const tempOccupancy = useMatrixOverlay(
    temporaryChanges,
    roomLoans,
    pengaturanWaktu,
  );

  return {
    visibleDays,
    regularRooms,
    visibleRooms,
    normalizedQuery,
    matchedCourseIds,
    prodiScheduledCount,
    slotOccupancy,
    kbkSlotOccupancy,
    kbkScheduledCount,
    kbkNightSlots,
    tempOccupancy,
  };
}
