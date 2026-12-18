import {
  getDosenDayTimeWindow,
  getEffectiveDosenCodes,
  getMorningMaxPos,
  getSegmentBounds,
  getSegmentTimeRange,
  getSegmentVisualSpan,
  getTotalPosForDay,
  isKbkPos,
  isKbkRoom,
  KBK_POS_END,
  KBK_POS_START,
  KBK_ROOM_MAX,
  timeToMinutes,
  type DayName,
  type PengaturanWaktu,
  type Ruangan,
} from './types';
import { type RawCourseRecord, type RawDosenRecord } from './courseRecords';

export interface CandidateSegmentInput {
  day: DayName;
  room: number;
  pos: number;
  len: number;
  includeBreak?: boolean;
}

export interface PlacementValidationResult {
  valid: boolean;
  reason: string | null;
  requiresSplitConfirm?: boolean;
  splitProposal?: CandidateSegmentInput[];
  splitValid?: boolean;
  splitReason?: string | null;
  crashProposal?: [CandidateSegmentInput];
  crashValid?: boolean;
  crashReason?: string | null;
  splitMessage?: string;
}

export function evaluatePlacementAgainstList(
  targetCourse: RawCourseRecord,
  candidateSegments: CandidateSegmentInput[],
  allCoursesList: RawCourseRecord[],
  strict: boolean,
  dosenMap: Map<string, RawDosenRecord>,
  roomsMap: Map<number, Ruangan>,
  pengaturanWaktu: PengaturanWaktu,
  ignoreCourseIds?: number | number[],
): PlacementValidationResult {
  const ignoreSet = new Set<number>(
    Array.isArray(ignoreCourseIds)
      ? ignoreCourseIds
      : ignoreCourseIds !== undefined
        ? [ignoreCourseIds]
        : [],
  );
  if (candidateSegments.length === 0) {
    return { valid: true, reason: null };
  }

  // Single segment touching or crossing break row: offer two choices (split/jump vs crash as 1 SKS)
  if (candidateSegments.length === 1) {
    const seg = candidateSegments[0]!;
    const includeBreak = Boolean(seg.includeBreak);
    const morningMax = getMorningMaxPos(seg.day, pengaturanWaktu);
    const endPos = seg.pos + seg.len - 1;
    const touchesBreak =
      seg.pos === 0 ||
      (seg.pos >= 1 && seg.pos <= morningMax && endPos > morningMax);

    if (!includeBreak && touchesBreak) {
      const splitProposal: CandidateSegmentInput[] =
        seg.pos === 0
          ? [
              {
                day: seg.day,
                room: seg.room,
                pos: morningMax + 1,
                len: seg.len,
                includeBreak: false,
              },
            ]
          : [
              {
                day: seg.day,
                room: seg.room,
                pos: seg.pos,
                len: morningMax - seg.pos + 1,
                includeBreak: false,
              },
              {
                day: seg.day,
                room: seg.room,
                pos: morningMax + 1,
                len: seg.len - (morningMax - seg.pos + 1),
                includeBreak: false,
              },
            ];

      const crashProposal: [CandidateSegmentInput] = [
        {
          day: seg.day,
          room: seg.room,
          pos: seg.pos,
          len: seg.len,
          includeBreak: true,
        },
      ];

      const splitValidation = evaluatePlacementAgainstList(
        targetCourse,
        splitProposal,
        allCoursesList,
        strict,
        dosenMap,
        roomsMap,
        pengaturanWaktu,
        ignoreCourseIds,
      );
      const crashValidation = evaluatePlacementAgainstList(
        targetCourse,
        crashProposal,
        allCoursesList,
        strict,
        dosenMap,
        roomsMap,
        pengaturanWaktu,
        ignoreCourseIds,
      );

      if (!splitValidation.valid && !crashValidation.valid) {
        return {
          valid: false,
          reason: splitValidation.reason ?? crashValidation.reason,
        };
      }

      const len1 = morningMax - seg.pos + 1;
      const len2 = seg.len - len1;
      const msg =
        seg.pos === 0
          ? `Mata kuliah ini (${seg.len} SKS) diletakkan pada jam istirahat. Pilih tabrak jam istirahat (istirahat dihitung 1 SKS) atau lompat dilanjutkan setelah istirahat?`
          : `Mata kuliah ini (${seg.len} SKS) akan menabrak jam istirahat. Pecah menjadi ${len1} SKS sebelum istirahat dan ${len2} SKS sesudah istirahat?`;

      return {
        valid: false,
        requiresSplitConfirm: true,
        splitProposal,
        splitValid: splitValidation.valid,
        splitReason: splitValidation.reason,
        crashProposal,
        crashValid: crashValidation.valid,
        crashReason: crashValidation.reason,
        splitMessage: msg,
        reason: msg,
      };
    }
  }

  if (candidateSegments.length === 2) {
    const [s1, s2] = candidateSegments as [
      CandidateSegmentInput,
      CandidateSegmentInput,
    ];
    if (s1.day !== s2.day || s1.room !== s2.room) {
      return {
        valid: false,
        reason:
          'Kedua segmen mata kuliah terpecah harus berada pada hari dan ruangan yang sama.',
      };
    }
  }

  for (const seg of candidateSegments) {
    const includeBreak = Boolean(seg.includeBreak);
    const dayTotalPos = getTotalPosForDay(seg.day);
    const segIsKbkRoom = isKbkRoom(seg.room);
    const segIsKbkPos = isKbkPos(seg.pos);

    if (seg.room < 1 || seg.room > KBK_ROOM_MAX) {
      return {
        valid: false,
        reason: `Nomor ruangan ${seg.room} tidak valid (harus 1–48 atau KBK Online 49–53).`,
      };
    }
    if (segIsKbkRoom) {
      if (!segIsKbkPos || seg.pos + seg.len - 1 > KBK_POS_END) {
        return {
          valid: false,
          reason: `Slot KBK Malam Online hanya menyediakan 3 Pos malam (M1–M3, 19:00–21:30) untuk maksimal 3 SKS.`,
        };
      }
    } else if (segIsKbkPos) {
      return {
        valid: false,
        reason:
          'Slot malam (Pos M1–M3) hanya dapat digunakan pada Ruang KBK Online.',
      };
    }

    const span = getSegmentVisualSpan(
      seg.day,
      seg.pos,
      seg.len,
      includeBreak,
      pengaturanWaktu,
    );
    if (!span.valid) {
      return {
        valid: false,
        reason: segIsKbkRoom
          ? `Slot KBK Malam Online hanya menyediakan 3 Pos malam (M1–M3, 19:00–21:30).`
          : `Sisa slot waktu pada sesi siang tidak cukup untuk ${seg.len} SKS (melebihi Pos ${dayTotalPos} untuk hari ${seg.day}).`,
      };
    }

    if (strict && !segIsKbkRoom) {
      const tr = getSegmentTimeRange(
        seg.day,
        seg.pos,
        seg.len,
        pengaturanWaktu,
        includeBreak,
      );
      const segStart = timeToMinutes(tr.startTime);
      const segEnd = timeToMinutes(tr.endTime);

      for (const code of getEffectiveDosenCodes(targetCourse)) {
        const d = dosenMap.get(code);
        if (!d) continue;
        const k = d.ketersediaan;
        if (!k.hari.includes(seg.day)) {
          return {
            valid: false,
            reason: `Dosen ${d.kode} (${d.nama}) tidak mengajar pada hari ${seg.day}.`,
          };
        }
        const dayWin = getDosenDayTimeWindow(k, seg.day);
        const allowStart = timeToMinutes(dayWin.startTime);
        // Allow 10-minute grace for 17:00 default end time so Pos 11 (16:20-17:10 at 50m/SKS) remains valid
        const rawEnd = timeToMinutes(dayWin.endTime);
        const allowEnd = dayWin.endTime === '17:00' ? rawEnd + 10 : rawEnd;
        if (segStart < allowStart || segEnd > allowEnd) {
          return {
            valid: false,
            reason: `Jam slot (${tr.label}) berada di luar jam ketersediaan Dosen ${d.kode} (${d.nama} pada hari ${seg.day}: ${dayWin.startTime}–${dayWin.endTime}).`,
          };
        }
      }
    }

    for (const other of allCoursesList) {
      if (other.id === targetCourse.id || ignoreSet.has(other.id)) {
        continue;
      }
      for (const otherSeg of other.segments) {
        if (otherSeg.day !== seg.day) continue;
        if (isKbkPos(seg.pos) !== isKbkPos(otherSeg.pos)) continue;
        const otherSpan = getSegmentBounds(
          otherSeg.pos,
          otherSeg.len,
          Boolean(otherSeg.includeBreak),
          span.morningMax,
          span.slots.length,
        );
        if (!otherSpan.valid) continue;
        const overlaps =
          Math.max(span.startIdx, otherSpan.startIdx) <=
          Math.min(span.endIdx, otherSpan.endIdx);
        if (!overlaps) continue;
        const hitIdx = Math.max(span.startIdx, otherSpan.startIdx);
        const hitSlot = span.slots[hitIdx];
        const hitLabel = hitSlot?.isBreak
          ? 'Jam Istirahat'
          : isKbkPos(seg.pos)
            ? `Malam M${(hitSlot?.pos ?? seg.pos) - KBK_POS_START + 1}`
            : `Pos ${hitSlot?.pos ?? seg.pos}`;

        // 1. Room conflict
        if (otherSeg.room === seg.room) {
          const roomKode = roomsMap.get(seg.room)?.kode ?? `Ruang ${seg.room}`;
          return {
            valid: false,
            reason: `Bentrok ruangan ${roomKode} pada hari ${seg.day} ${hitLabel} dengan MK ${other.kode} (${other.prodi} ${other.semester}${other.kelas}).`,
          };
        }

        if (!strict) continue;

        // 2. Lecturer conflict
        const myCodes = getEffectiveDosenCodes(targetCourse);
        const otherCodes = getEffectiveDosenCodes(other);
        const sharedCode = myCodes.find((c) => otherCodes.includes(c));
        if (sharedCode) {
          const d = dosenMap.get(sharedCode);
          const otherRoomKode =
            roomsMap.get(otherSeg.room)?.kode ?? `Ruang ${otherSeg.room}`;
          return {
            valid: false,
            reason: `Bentrok dosen ${sharedCode} (${d?.nama ?? sharedCode}) pada hari ${seg.day} ${hitLabel} dengan MK ${other.kode} di ${otherRoomKode}.`,
          };
        }

        // 3. Student Cohort conflict (Prodi|Semester|Kelas)
        const myCohort = `${targetCourse.prodi}|${targetCourse.semester}|${targetCourse.kelas}`;
        const otherCohort = `${other.prodi}|${other.semester}|${other.kelas}`;
        if (myCohort === otherCohort) {
          const otherRoomKode =
            roomsMap.get(otherSeg.room)?.kode ?? `Ruang ${otherSeg.room}`;
          return {
            valid: false,
            reason: `Bentrok kelompok mahasiswa (${targetCourse.prodi} Semester ${targetCourse.semester} Kelas ${targetCourse.kelas}) pada hari ${seg.day} ${hitLabel} dengan MK ${other.kode} di ${otherRoomKode}.`,
          };
        }
      }
    }
  }

  return { valid: true, reason: null };
}
