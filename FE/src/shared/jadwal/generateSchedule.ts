import {
  ALL_DAYS,
  buildDayTimeSlots,
  DEFAULT_RUANGAN,
  getDosenDayTimeWindow,
  getEffectiveDosenCodes,
  getMorningMaxPos,
  getTotalPosForDay,
  isLectureRoom,
  normalizeProdi,
  RPL_LAB_ROOM_CODES,
  timeToMinutes,
  WORK_DAYS,
  type ActiveDosenMode,
  type AuditReport,
  type DayName,
  type LecturerAuditMetric,
  type PengaturanWaktu,
  type Ruangan,
} from './types';
import { type RawCourseRecord, type RawDosenRecord } from './courseRecords';
import { type CandidateSegmentInput } from './placement';
import {
  compareNaturalAscii,
  normalizeWorkDaysOrder,
  compareCoursesCanonically,
} from './courseOrdering';

export function generateSchedulePlan(
  currentCourses: RawCourseRecord[],
  currentDosen: RawDosenRecord[],
  currentSettings: PengaturanWaktu,
  dedicatedLabRouting: boolean,
  rooms: readonly Ruangan[] = DEFAULT_RUANGAN,
) {
  const currentDosenMap = new Map(currentDosen.map((d) => [d.kode, d]));
  const regularRooms = rooms.filter(isLectureRoom).map((room) => room.id);
  const regularRoomIds = new Set(regularRooms);
  const roomIdsByCode = new Map(
    rooms.map((room) => [room.kode.trim().toUpperCase(), room.id]),
  );
  const withDedicatedRooms = (codes: readonly string[]) => [
    ...codes.flatMap((code) => roomIdsByCode.get(code) ?? []),
    ...regularRooms,
  ];

  const readyList = currentCourses.filter((c) => c.statusAntrean === 'ready');

  const slotTimesByDay: Record<
    DayName,
    Record<number, { start: number; end: number }>
  > = {
    SENIN: {},
    SELASA: {},
    RABU: {},
    KAMIS: {},
    JUMAT: {},
  };

  for (const day of ALL_DAYS) {
    for (const s of buildDayTimeSlots(day, currentSettings)) {
      if (!s.isBreak && s.pos !== null) {
        slotTimesByDay[day][s.pos] = {
          start: timeToMinutes(s.startTime),
          end: timeToMinutes(s.endTime),
        };
      }
    }
  }

  const computeDayWindowsForCodes = (codes: string[]) => {
    let candidateDays: DayName[] = [...WORK_DAYS];
    codes.forEach((code, idx) => {
      const k = currentDosenMap.get(code)?.ketersediaan;
      const dDays = k?.hari ?? [...WORK_DAYS];
      if (idx === 0) {
        candidateDays = [...dDays];
      } else {
        candidateDays = candidateDays.filter((d) => dDays.includes(d));
      }
    });
    candidateDays = normalizeWorkDaysOrder(candidateDays);

    const dayWindows: Partial<Record<DayName, { start: number; end: number }>> =
      {};
    const validDays: DayName[] = [];

    for (const day of candidateDays) {
      let winStart = timeToMinutes('07:00');
      let winEnd = timeToMinutes('18:00');
      for (const code of codes) {
        const k = currentDosenMap.get(code)?.ketersediaan;
        const dw = getDosenDayTimeWindow(k, day);
        winStart = Math.max(winStart, timeToMinutes(dw.startTime));
        winEnd = Math.min(winEnd, timeToMinutes(dw.endTime));
      }
      if (winStart < winEnd) {
        dayWindows[day] = { start: winStart, end: winEnd };
        validDays.push(day);
      }
    }

    return { allowedDays: validDays, dayWindows };
  };

  const hasUsableSlotForSks = (
    sks: number,
    allowedDays: DayName[],
    dayWindows: Partial<Record<DayName, { start: number; end: number }>>,
  ): boolean => {
    for (const day of allowedDays) {
      const dayWin = dayWindows[day];
      if (!dayWin) continue;
      const morningMax = getMorningMaxPos(day, currentSettings);
      const maxAutoPos = getTotalPosForDay(day);
      for (let pos = 1; pos <= maxAutoPos; pos++) {
        const endPos = pos + sks - 1;
        if (pos <= morningMax && endPos > morningMax) continue;
        if (endPos > maxAutoPos) continue;
        const sTime = slotTimesByDay[day][pos]?.start ?? 0;
        const eTime = slotTimesByDay[day][endPos]?.end ?? 9999;
        if (sTime >= dayWin.start && eTime <= dayWin.end) {
          return true;
        }
      }
    }
    return false;
  };

  // Opsi B + Opsi 1: Auto-split non-intersecting 2-lecturer groups with N >= 2 classes:
  // ceil(N/2) -> 'dosen1', floor(N/2) -> 'dosen2'. N = 1 stays 'both' (parked).
  const resolvedModeByCourseId = new Map<number, ActiveDosenMode>();
  const nonIntersectingGroups = new Map<string, RawCourseRecord[]>();

  for (const mk of readyList) {
    const existingMode = mk.activeDosenMode ?? 'both';
    resolvedModeByCourseId.set(mk.id, existingMode);
    if (mk.kebutuhanRuang === 'Online' || mk.sks === 0) continue;
    if (
      existingMode !== 'both' ||
      !mk.kodeDosen1 ||
      !mk.kodeDosen2 ||
      mk.kodeDosen1 === mk.kodeDosen2
    ) {
      continue;
    }

    const pairWin = computeDayWindowsForCodes([mk.kodeDosen1, mk.kodeDosen2]);
    if (!hasUsableSlotForSks(mk.sks, pairWin.allowedDays, pairWin.dayWindows)) {
      const d1Key = (currentDosenMap.get(mk.kodeDosen1)?.nama ?? mk.kodeDosen1)
        .trim()
        .toUpperCase();
      const d2Key = (currentDosenMap.get(mk.kodeDosen2)?.nama ?? mk.kodeDosen2)
        .trim()
        .toUpperCase();
      const groupKey = `${normalizeProdi(mk.prodi).toUpperCase()}|${mk.kode.trim().toUpperCase()}|${mk.nama.trim().toUpperCase()}|${mk.semester.trim().toUpperCase()}|${d1Key}|${d2Key}`;
      const bucket = nonIntersectingGroups.get(groupKey) ?? [];
      bucket.push(mk);
      nonIntersectingGroups.set(groupKey, bucket);
    }
  }

  for (const group of nonIntersectingGroups.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort(
      (a, b) =>
        compareNaturalAscii(a.kelas, b.kelas) ||
        compareCoursesCanonically(a, b, currentDosenMap),
    );
    const firstHalf = Math.ceil(sorted.length / 2);
    sorted.forEach((mk, idx) => {
      resolvedModeByCourseId.set(mk.id, idx < firstHalf ? 'dosen1' : 'dosen2');
    });
  }

  const getCourseEffectiveCodes = (mk: RawCourseRecord): string[] =>
    getEffectiveDosenCodes({
      kodeDosen1: mk.kodeDosen1,
      kodeDosen2: mk.kodeDosen2,
      activeDosenMode:
        resolvedModeByCourseId.get(mk.id) ?? mk.activeDosenMode ?? 'both',
    });

  const lecturerTotalSks: Record<string, number> = {};

  for (const mk of readyList) {
    if (mk.kebutuhanRuang === 'Online' || mk.sks === 0) continue;
    for (const code of getCourseEffectiveCodes(mk)) {
      lecturerTotalSks[code] = (lecturerTotalSks[code] ?? 0) + mk.sks;
    }
  }

  let onlineCount = 0;
  let zeroSksCount = 0;
  let overflowCount = 0;
  const stage1: RawCourseRecord[] = [];
  const stage2: RawCourseRecord[] = [];

  for (const mk of readyList) {
    if (mk.kebutuhanRuang === 'Online') {
      onlineCount++;
      continue;
    }
    if (mk.sks === 0) {
      zeroSksCount++;
      continue;
    }
    if (mk.kebutuhanRuang === 'Laboratorium Praktikum') {
      stage2.push(mk);
    } else {
      stage1.push(mk);
    }
  }

  const hasCustom = (mk: RawCourseRecord): number => {
    for (const code of getCourseEffectiveCodes(mk)) {
      if (currentDosenMap.get(code)?.ketersediaan.isCustom) return 1;
    }
    return 0;
  };

  const sorter = (a: RawCourseRecord, b: RawCourseRecord): number => {
    const cDiff = hasCustom(b) - hasCustom(a);
    if (cDiff !== 0) return cDiff;
    if (b.sks !== a.sks) return b.sks - a.sks;
    const aCodes = getCourseEffectiveCodes(a);
    const bCodes = getCourseEffectiveCodes(b);
    const aTot = aCodes.reduce(
      (sum, code) => sum + (lecturerTotalSks[code] ?? 0),
      0,
    );
    const bTot = bCodes.reduce(
      (sum, code) => sum + (lecturerTotalSks[code] ?? 0),
      0,
    );
    if (bTot !== aTot) return bTot - aTot;
    const aTeam = aCodes.length > 1 ? 1 : 0;
    const bTeam = bCodes.length > 1 ? 1 : 0;
    if (bTeam !== aTeam) return bTeam - aTeam;
    return compareCoursesCanonically(a, b, currentDosenMap);
  };

  stage1.sort(sorter);
  stage2.sort(sorter);

  const roomBusy = new Map<string, number>();
  const lecturerBusy = new Map<string, number>();
  const cohortBusy = new Map<string, number>();
  const courseById = new Map<number, RawCourseRecord>(
    readyList.map((c) => [c.id, c]),
  );
  const overflowCourses: RawCourseRecord[] = [];

  const lecturerDailySks: Record<string, Record<DayName, number>> = {};
  const lecturerSessionSks: Record<string, { pagi: number; siang: number }> =
    {};
  const lecturerRoomUses: Record<string, Record<number, number>> = {};
  const roomTotalUses: Record<number, number> = {};
  const matrixDailySks: Record<DayName, number> = {
    SENIN: 0,
    SELASA: 0,
    RABU: 0,
    KAMIS: 0,
    JUMAT: 0,
  };
  const matrixSessionSks = { pagi: 0, siang: 0 };

  const placements = new Map<number, CandidateSegmentInput>();
  const parkedReasons = new Map<number, string>();

  for (const mk of readyList) {
    if (mk.kebutuhanRuang === 'Online') {
      parkedReasons.set(mk.id, 'Mata kuliah Online/Daring');
    } else if (mk.sks === 0) {
      parkedReasons.set(mk.id, 'Mata kuliah 0 SKS');
    }
  }

  const getCourseWindow = (mk: RawCourseRecord) => {
    const codes = getCourseEffectiveCodes(mk);
    const { allowedDays, dayWindows } = computeDayWindowsForCodes(codes);
    return { codes, allowedDays, dayWindows };
  };

  const getCourseTargetRooms = (mk: RawCourseRecord): number[] => {
    const normCourseProdi = normalizeProdi(mk.prodi).toUpperCase();
    if (
      dedicatedLabRouting &&
      mk.kebutuhanRuang === 'Laboratorium Praktikum' &&
      normCourseProdi === 'RPL'
    ) {
      return withDedicatedRooms(RPL_LAB_ROOM_CODES);
    }
    if (
      dedicatedLabRouting &&
      mk.kebutuhanRuang === 'Laboratorium Praktikum' &&
      normCourseProdi === 'TEKNIK KOMPUTER'
    ) {
      return withDedicatedRooms(['20.4E.01.004', '20.4E.02.001', 'A3.012']);
    }
    if (dedicatedLabRouting && normCourseProdi === 'PMM') {
      return withDedicatedRooms(['A3.006', 'A3.012']);
    }
    return regularRooms;
  };

  const commitPlacement = (
    mk: RawCourseRecord,
    cand: CandidateSegmentInput,
  ) => {
    const codes = getCourseEffectiveCodes(mk);
    const cohort = `${mk.prodi}|${mk.semester}|${mk.kelas}`;
    placements.set(mk.id, cand);
    for (let p = cand.pos; p < cand.pos + mk.sks; p++) {
      roomBusy.set(`${cand.day}|${cand.room}|${p}`, mk.id);
      cohortBusy.set(`${cohort}|${cand.day}|${p}`, mk.id);
      for (const code of codes) {
        lecturerBusy.set(`${code}|${cand.day}|${p}`, mk.id);
      }
    }
    const morningMax = getMorningMaxPos(cand.day, currentSettings);
    const chosenSession = cand.pos <= morningMax ? 'pagi' : 'siang';
    matrixDailySks[cand.day] += mk.sks;
    matrixSessionSks[chosenSession] += mk.sks;
    roomTotalUses[cand.room] = (roomTotalUses[cand.room] ?? 0) + 1;
    for (const code of codes) {
      lecturerDailySks[code] ??= {
        SENIN: 0,
        SELASA: 0,
        RABU: 0,
        KAMIS: 0,
        JUMAT: 0,
      };
      lecturerDailySks[code][cand.day] += mk.sks;
      lecturerSessionSks[code] ??= { pagi: 0, siang: 0 };
      lecturerSessionSks[code][chosenSession] += mk.sks;
      lecturerRoomUses[code] ??= {};
      lecturerRoomUses[code][cand.room] =
        (lecturerRoomUses[code][cand.room] ?? 0) + 1;
    }
  };

  const uncommitPlacement = (
    mk: RawCourseRecord,
    cand: CandidateSegmentInput,
  ) => {
    const codes = getCourseEffectiveCodes(mk);
    const cohort = `${mk.prodi}|${mk.semester}|${mk.kelas}`;
    placements.delete(mk.id);
    for (let p = cand.pos; p < cand.pos + mk.sks; p++) {
      roomBusy.delete(`${cand.day}|${cand.room}|${p}`);
      cohortBusy.delete(`${cohort}|${cand.day}|${p}`);
      for (const code of codes) {
        lecturerBusy.delete(`${code}|${cand.day}|${p}`);
      }
    }
    const morningMax = getMorningMaxPos(cand.day, currentSettings);
    const chosenSession = cand.pos <= morningMax ? 'pagi' : 'siang';
    matrixDailySks[cand.day] = Math.max(0, matrixDailySks[cand.day] - mk.sks);
    matrixSessionSks[chosenSession] = Math.max(
      0,
      matrixSessionSks[chosenSession] - mk.sks,
    );
    roomTotalUses[cand.room] = Math.max(0, (roomTotalUses[cand.room] ?? 0) - 1);
    for (const code of codes) {
      if (lecturerDailySks[code]) {
        lecturerDailySks[code][cand.day] = Math.max(
          0,
          (lecturerDailySks[code][cand.day] ?? 0) - mk.sks,
        );
      }
      if (lecturerSessionSks[code]) {
        lecturerSessionSks[code][chosenSession] = Math.max(
          0,
          lecturerSessionSks[code][chosenSession] - mk.sks,
        );
      }
      if (lecturerRoomUses[code]) {
        const nextUse = (lecturerRoomUses[code][cand.room] ?? 1) - 1;
        if (nextUse <= 0) {
          delete lecturerRoomUses[code][cand.room];
        } else {
          lecturerRoomUses[code][cand.room] = nextUse;
        }
      }
    }
  };

  const findBestSlotForCourse = (
    mk: RawCourseRecord,
  ): CandidateSegmentInput | null => {
    const { codes, allowedDays, dayWindows } = getCourseWindow(mk);
    if (allowedDays.length === 0) return null;
    const cohort = `${mk.prodi}|${mk.semester}|${mk.kelas}`;
    const targetRooms = getCourseTargetRooms(mk);

    let bestCandidate: CandidateSegmentInput | null = null;
    let bestTuple: number[] | null = null;

    for (const day of allowedDays) {
      const dayWin = dayWindows[day];
      if (!dayWin) continue;
      const morningMax = getMorningMaxPos(day, currentSettings);
      const maxAutoPos = getTotalPosForDay(day);
      for (let pos = 1; pos <= maxAutoPos; pos++) {
        const endPos = pos + mk.sks - 1;
        if (pos <= morningMax && endPos > morningMax) continue;
        if (endPos > maxAutoPos) continue;

        const sTime = slotTimesByDay[day][pos]?.start ?? 0;
        const eTime = slotTimesByDay[day][endPos]?.end ?? 9999;
        if (sTime < dayWin.start || eTime > dayWin.end) continue;

        let conflict = false;
        for (let p = pos; p <= endPos; p++) {
          if (cohortBusy.has(`${cohort}|${day}|${p}`)) {
            conflict = true;
            break;
          }
          for (const code of codes) {
            if (lecturerBusy.has(`${code}|${day}|${p}`)) {
              conflict = true;
              break;
            }
          }
          if (conflict) break;
        }
        if (conflict) continue;

        for (let rIdx = 0; rIdx < targetRooms.length; rIdx++) {
          const room = targetRooms[rIdx]!;
          let roomTaken = false;
          for (let p = pos; p <= endPos; p++) {
            if (roomBusy.has(`${day}|${room}|${p}`)) {
              roomTaken = true;
              break;
            }
          }
          if (roomTaken) continue;

          const sessionKey = pos <= morningMax ? 'pagi' : 'siang';
          let lecDayLoad = 0;
          let lecSessionLoad = 0;
          for (const code of codes) {
            lecDayLoad = Math.max(
              lecDayLoad,
              lecturerDailySks[code]?.[day] ?? 0,
            );
            lecSessionLoad = Math.max(
              lecSessionLoad,
              lecturerSessionSks[code]?.[sessionKey] ?? 0,
            );
          }
          const matDayLoad = matrixDailySks[day] ?? 0;
          const matSessionLoad = matrixSessionSks[sessionKey];
          let roomUses = 0;
          for (const code of codes) {
            roomUses += lecturerRoomUses[code]?.[room] ?? 0;
          }

          const roomBucket = regularRoomIds.has(room) ? 1 : 0;
          const globalRoomUse = roomTotalUses[room] ?? 0;

          const tuple = [
            lecDayLoad,
            lecSessionLoad,
            matDayLoad,
            matSessionLoad,
            roomUses,
            pos,
            roomBucket,
            globalRoomUse,
            rIdx,
          ];

          if (!bestTuple || compareTuple(tuple, bestTuple) < 0) {
            bestTuple = tuple;
            bestCandidate = { day, room, pos, len: mk.sks };
          }
        }
      }
    }

    return bestCandidate;
  };

  for (const mk of [...stage1, ...stage2]) {
    const { allowedDays } = getCourseWindow(mk);
    if (allowedDays.length === 0) {
      parkedReasons.set(
        mk.id,
        'Irisan hari/jam ketersediaan Dosen 1 dan Dosen 2 kosong. Klik kartu untuk memilih jadwal Dosen 1 atau Dosen 2.',
      );
      overflowCount++;
      continue;
    }

    const bestCandidate = findBestSlotForCourse(mk);
    if (!bestCandidate) {
      parkedReasons.set(
        mk.id,
        'Tidak mendapat slot ruang yang bebas bentrok pada jam dosen & kelompok mahasiswa.',
      );
      overflowCount++;
      overflowCourses.push(mk);
      continue;
    }

    commitPlacement(mk, bestCandidate);
  }

  // Pass 2: Auto-Relokasi (1-hop Swap/Repair) untuk MK yang sempat terpental ke overflow
  for (const mk of overflowCourses) {
    const { codes, allowedDays, dayWindows } = getCourseWindow(mk);
    if (allowedDays.length === 0) continue;
    const cohort = `${mk.prodi}|${mk.semester}|${mk.kelas}`;
    const targetRooms = getCourseTargetRooms(mk);

    let repaired = false;
    for (const day of allowedDays) {
      if (repaired) break;
      const dayWin = dayWindows[day];
      if (!dayWin) continue;
      const morningMax = getMorningMaxPos(day, currentSettings);
      const maxAutoPos = getTotalPosForDay(day);
      for (let pos = 1; pos <= maxAutoPos; pos++) {
        if (repaired) break;
        const endPos = pos + mk.sks - 1;
        if (pos <= morningMax && endPos > morningMax) continue;
        if (endPos > maxAutoPos) continue;

        const sTime = slotTimesByDay[day][pos]?.start ?? 0;
        const eTime = slotTimesByDay[day][endPos]?.end ?? 9999;
        if (sTime < dayWin.start || eTime > dayWin.end) continue;

        for (const room of targetRooms) {
          const blockerIds = new Set<number>();
          for (let p = pos; p <= endPos; p++) {
            const rOwner = roomBusy.get(`${day}|${room}|${p}`);
            if (rOwner !== undefined) blockerIds.add(rOwner);
            const cOwner = cohortBusy.get(`${cohort}|${day}|${p}`);
            if (cOwner !== undefined) blockerIds.add(cOwner);
            for (const code of codes) {
              const lOwner = lecturerBusy.get(`${code}|${day}|${p}`);
              if (lOwner !== undefined) blockerIds.add(lOwner);
            }
          }

          if (blockerIds.size !== 1) continue;
          const blockerId = Array.from(blockerIds)[0]!;
          const blockerCourse = courseById.get(blockerId);
          const blockerPlacement = placements.get(blockerId);
          if (!blockerCourse || !blockerPlacement) continue;

          // Temporarily displace blocker and place mk
          uncommitPlacement(blockerCourse, blockerPlacement);
          const candidateForMk: CandidateSegmentInput = {
            day,
            room,
            pos,
            len: mk.sks,
          };
          commitPlacement(mk, candidateForMk);

          const altForBlocker = findBestSlotForCourse(blockerCourse);
          if (altForBlocker) {
            commitPlacement(blockerCourse, altForBlocker);
            parkedReasons.delete(mk.id);
            overflowCount = Math.max(0, overflowCount - 1);
            repaired = true;
            break;
          }

          // Rollback if blocker cannot be relocated cleanly
          uncommitPlacement(mk, candidateForMk);
          commitPlacement(blockerCourse, blockerPlacement);
        }
      }
    }
  }

  const nextCourses: RawCourseRecord[] = currentCourses.map((c) => {
    if (c.statusAntrean !== 'ready') return c;
    const nextMode =
      resolvedModeByCourseId.get(c.id) ?? c.activeDosenMode ?? 'both';
    const pl = placements.get(c.id);
    if (pl) {
      return {
        ...c,
        activeDosenMode: nextMode,
        segments: [pl],
        parkedReason: null,
      };
    }
    return {
      ...c,
      activeDosenMode: nextMode,
      segments: [],
      parkedReason: parkedReasons.get(c.id) ?? 'Belum terjadwal',
    };
  });

  const lecturerMetrics: LecturerAuditMetric[] = [];
  const balancingNotes: AuditReport['balancing_notes'] = [];
  let maxDailyDiff = 0;
  let singleRoomLecturersCount = 0;

  for (const [code, byDay] of Object.entries(lecturerDailySks)) {
    const d = currentDosenMap.get(code);
    const allowed = d?.ketersediaan.hari ?? [...WORK_DAYS];
    const allVals = allowed.map((day) => byDay[day] ?? 0);
    const activeVals = allVals.filter((v) => v > 0);

    const roomMap = lecturerRoomUses[code] ?? {};
    const totalClasses = Object.values(roomMap).reduce((a, b) => a + b, 0);
    const distinctRooms = Object.keys(roomMap).length;
    if (totalClasses >= 2 && distinctRooms === 1) {
      singleRoomLecturersCount++;
    }

    // Compare across active teaching days when lecturer teaches fewer classes than available days,
    // or across all allowed days if classes were stacked onto fewer days than available.
    const stackedWhenEmptyDayAvailable =
      totalClasses > activeVals.length && activeVals.length < allowed.length;
    const comparisonVals =
      stackedWhenEmptyDayAvailable || activeVals.length === 0
        ? allVals
        : activeVals;

    const maxSks = comparisonVals.length > 0 ? Math.max(...comparisonVals) : 0;
    const minSks = comparisonVals.length > 0 ? Math.min(...comparisonVals) : 0;
    const diff = maxSks - minSks;
    maxDailyDiff = Math.max(maxDailyDiff, diff);

    let catatan: string | null = null;
    // Only report a balancing warning when a lecturer has >= 2 classes and an actual imbalance (> 3 SKS or stacked days)
    if (totalClasses >= 2 && diff > 3) {
      catatan =
        allowed.length <= 1
          ? 'Dosen hanya mengizinkan 1 hari mengajar.'
          : 'Beban SKS menumpuk di hari tertentu karena keterbatasan slot bebas bentrok cohort.';
      balancingNotes.push({
        kodeDosen: code,
        namaDosen: d?.nama ?? code,
        selisihSksHarian: diff,
        alasan: catatan,
      });
    }

    lecturerMetrics.push({
      kodeDosen: code,
      namaDosen: d?.nama ?? code,
      maxDailySks: maxSks,
      minDailySks: minSks,
      selisihSksHarian: diff,
      totalKelasTerjadwal: totalClasses,
      jumlahRuangBerbeda: distinctRooms,
      catatan,
    });
  }

  const audit: AuditReport = {
    scheduled_count: placements.size,
    parked_count: onlineCount + zeroSksCount + overflowCount,
    parked_breakdown: {
      online: onlineCount,
      zero_sks: zeroSksCount,
      overflow: overflowCount,
    },
    conflicts_count: 0,
    max_daily_sks_diff: maxDailyDiff,
    single_room_lecturers_count: singleRoomLecturersCount,
    matrix_daily_sks: matrixDailySks,
    lecturer_metrics: lecturerMetrics,
    balancing_notes: balancingNotes,
    generated_at: new Date().toISOString(),
  };
  return { nextCourses, audit };
}

function compareTuple(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) return (a[i] ?? 0) - (b[i] ?? 0);
  }
  return 0;
}
