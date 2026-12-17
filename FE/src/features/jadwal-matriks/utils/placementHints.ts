import { matrixSlotKey } from './matrixFormatting';
import {
  ALL_DAYS,
  formatSemesterKelas,
  getEffectiveDosenCodes,
  getMorningMaxPos,
  getSegmentTimeRange,
  getTotalPosForDay,
  KBK_ONLINE_ROOMS,
  KBK_POS_END,
  KBK_POS_START,
  type DayName,
  type MataKuliah,
  type JadwalStoreContextValue,
  type PengaturanWaktu,
} from '../../../shared/jadwal';
import type { SlotOccupancy } from '../types';

export function getPlacementHints(
  detailCourse: MataKuliah | null,
  pengaturanWaktu: PengaturanWaktu,
  rooms: JadwalStoreContextValue['rooms'],
  slotOccupancy: SlotOccupancy,
  validatePlacement: JadwalStoreContextValue['validatePlacement'],
) {
  if (
    !detailCourse ||
    detailCourse.segments.length > 0 ||
    detailCourse.sks <= 0
  ) {
    return [];
  }

  const len = detailCourse.sks;
  type HintItem = {
    kind: 'direct' | 'relocate' | 'replace';
    day: DayName;
    roomId: number;
    roomKode: string;
    roomLabel: string;
    pos: number;
    timeLabel: string;
    displacedIds: number[];
    displacedSummary: string | null;
    relocateTarget?: {
      courseId: number;
      day: DayName;
      roomId: number;
      roomKode: string;
      pos: number;
      len: number;
      timeLabel: string;
    };
  };

  const directHints: HintItem[] = [];
  const relocateHints: HintItem[] = [];
  const replaceHints: HintItem[] = [];

  // Online courses get direct KBK Malam Online slot suggestions (19:00-21:30)
  if (detailCourse.kebutuhanRuang === 'Online') {
    for (const day of ALL_DAYS) {
      if (directHints.length >= 5) break;
      for (let pos = KBK_POS_START; pos <= KBK_POS_END; pos++) {
        if (directHints.length >= 5) break;
        if (pos + len - 1 > KBK_POS_END) continue;
        const timeLabel = getSegmentTimeRange(
          day,
          pos,
          len,
          pengaturanWaktu,
        ).label;
        for (const room of KBK_ONLINE_ROOMS) {
          if (directHints.length >= 5) break;
          const check = validatePlacement(detailCourse.id, [
            { day, room: room.id, pos, len },
          ]);
          if (check.valid) {
            directHints.push({
              kind: 'direct',
              day,
              roomId: room.id,
              roomKode: room.kode,
              roomLabel: room.label,
              pos,
              timeLabel,
              displacedIds: [],
              displacedSummary: null,
            });
          }
        }
      }
    }
    return directHints;
  }

  const findFreeSlotForDisplaced = (
    displaced: MataKuliah,
    blockedDay: DayName,
    blockedRoom: number,
    blockedPos: number,
    blockedLen: number,
  ) => {
    const dLen = Math.max(1, displaced.sks);
    const blockedEnd = blockedPos + blockedLen - 1;
    for (const rDay of ALL_DAYS) {
      const rMorningMax = getMorningMaxPos(rDay, pengaturanWaktu);
      const rTotalPos = getTotalPosForDay(rDay);
      for (let rPos = 1; rPos <= rTotalPos; rPos++) {
        const rEnd = rPos + dLen - 1;
        if (rPos <= rMorningMax && rEnd > rMorningMax) continue;
        if (rEnd > rTotalPos) continue;

        for (const rRoom of rooms) {
          if (
            rDay === blockedDay &&
            rRoom.id === blockedRoom &&
            Math.max(rPos, blockedPos) <= Math.min(rEnd, blockedEnd)
          ) {
            continue;
          }
          let roomFull = false;
          for (let p = rPos; p <= rEnd; p++) {
            if (slotOccupancy.has(matrixSlotKey(rDay, rRoom.id, p))) {
              roomFull = true;
              break;
            }
          }
          if (roomFull) continue;

          if (
            rDay === blockedDay &&
            Math.max(rPos, blockedPos) <= Math.min(rEnd, blockedEnd)
          ) {
            const sharesCohort = displaced.cohort === detailCourse.cohort;
            const myCodes = getEffectiveDosenCodes(detailCourse);
            const dispCodes = getEffectiveDosenCodes(displaced);
            const sharesLecturer = myCodes.some((c) => dispCodes.includes(c));
            if (sharesCohort || sharesLecturer) continue;
          }

          const rCheck = validatePlacement(
            displaced.id,
            [{ day: rDay, room: rRoom.id, pos: rPos, len: dLen }],
            detailCourse.id,
          );
          if (!rCheck.valid) continue;

          return {
            courseId: displaced.id,
            day: rDay,
            roomId: rRoom.id,
            roomKode: rRoom.kode,
            pos: rPos,
            len: dLen,
            timeLabel: getSegmentTimeRange(rDay, rPos, dLen, pengaturanWaktu)
              .label,
          };
        }
      }
    }
    return undefined;
  };

  for (const day of ALL_DAYS) {
    if (directHints.length >= 5) break;
    const dayMorningMax = getMorningMaxPos(day, pengaturanWaktu);
    const dayTotalPos = getTotalPosForDay(day);
    for (let pos = 1; pos <= dayTotalPos; pos++) {
      if (directHints.length >= 5) break;
      const endPos = pos + len - 1;
      if (pos <= dayMorningMax && endPos > dayMorningMax) continue;
      if (endPos > dayTotalPos) continue;

      const timeLabel = getSegmentTimeRange(
        day,
        pos,
        len,
        pengaturanWaktu,
      ).label;

      for (const room of rooms) {
        if (directHints.length >= 5) break;

        const blockerMap = new Map<number, MataKuliah>();
        for (let p = pos; p <= endPos; p++) {
          const occ = slotOccupancy.get(matrixSlotKey(day, room.id, p));
          if (occ && occ.course.id !== detailCourse.id) {
            blockerMap.set(occ.course.id, occ.course);
          }
        }

        if (blockerMap.size === 0) {
          const directCheck = validatePlacement(detailCourse.id, [
            { day, room: room.id, pos, len },
          ]);
          if (directCheck.valid) {
            directHints.push({
              kind: 'direct',
              day,
              roomId: room.id,
              roomKode: room.kode,
              roomLabel: room.label,
              pos,
              timeLabel,
              displacedIds: [],
              displacedSummary: null,
            });
          } else if (
            directCheck.reason &&
            (directCheck.reason.includes('Bentrok dosen') ||
              directCheck.reason.includes('Bentrok kelompok mahasiswa') ||
              directCheck.reason.includes('ketersediaan'))
          ) {
            // Slot has no room blocker yet failed on lecturer/cohort availability at this (day, pos):
            // no need to check other rooms for the same (day, pos).
            break;
          }
          continue;
        }

        if (
          blockerMap.size === 1 &&
          (relocateHints.length < 4 || replaceHints.length < 2)
        ) {
          const targetDisplace = Array.from(blockerMap.values())[0]!;
          const replaceCheck = validatePlacement(
            detailCourse.id,
            [{ day, room: room.id, pos, len }],
            [targetDisplace.id],
          );
          if (replaceCheck.valid) {
            const freeForDisplaced = findFreeSlotForDisplaced(
              targetDisplace,
              day,
              room.id,
              pos,
              len,
            );
            if (freeForDisplaced && relocateHints.length < 4) {
              relocateHints.push({
                kind: 'relocate',
                day,
                roomId: room.id,
                roomKode: room.kode,
                roomLabel: room.label,
                pos,
                timeLabel,
                displacedIds: [targetDisplace.id],
                displacedSummary: `${targetDisplace.kode} (${formatSemesterKelas(targetDisplace.semester, targetDisplace.kelas)})`,
                relocateTarget: freeForDisplaced,
              });
            } else if (!freeForDisplaced && replaceHints.length < 2) {
              replaceHints.push({
                kind: 'replace',
                day,
                roomId: room.id,
                roomKode: room.kode,
                roomLabel: room.label,
                pos,
                timeLabel,
                displacedIds: [targetDisplace.id],
                displacedSummary: `${targetDisplace.kode} (${formatSemesterKelas(targetDisplace.semester, targetDisplace.kelas)})`,
              });
            }
          }
        }
      }
    }
  }

  return [...directHints, ...relocateHints, ...replaceHints].slice(0, 5);
}
