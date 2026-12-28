import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildBookableRooms } from '../campus-map';
import {
  buildDayTimeSlots,
  buildFilteredCoursesCsv,
  buildFilteredCoursesXlsx,
  buildFullMatrixXlsx,
  buildKaprodiTemplateXlsx,
  buildKbkNightTimeSlots,
  buildOfflineHtmlDocument,
  DEFAULT_RUANGAN,
  extractZipEntries,
  formatSegmentPosLabel,
  getMorningMaxPos,
  getSegmentTimeRange,
  getSegmentVisualSpan,
  getTotalPosForDay,
  JadwalProvider,
  KBK_ONLINE_ROOMS,
  KBK_POS_START,
  matchDosenByCodeOrName,
  normalizeDecimalText,
  normalizeSks,
  parseXlsxRowsByCoordinate,
  sortMatrixRooms,
  splitCombinedClasses,
  useJadwalCourses,
  useJadwalCourseActions,
  useJadwalGenerator,
  useJadwalPlacement,
  useJadwalDosen,
  useJadwalRooms,
  useJadwalTime,
  type ParsedCourseRow,
} from './index';

describe('PRD Mind Mapping Jadwal 2023/2024 (v1.3) shared utilities', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('normalizes SKS (no default 2), decimal text, and combined classes (FR-M5, FR-M6, FR-M7)', () => {
    expect(normalizeSks('[Data Belum Tersedia]')).toBe(0);
    expect(normalizeSks('')).toBe(0);
    expect(normalizeSks('0.0')).toBe(0);
    expect(normalizeSks('3')).toBe(3);

    expect(normalizeDecimalText('7.0')).toBe('7');
    expect(splitCombinedClasses('3A & B')).toEqual(['3A', '3B']);
    expect(splitCombinedClasses('3A, 3B')).toEqual(['3A', '3B']);
    expect(splitCombinedClasses('3A / 3B')).toEqual(['3A', '3B']);
    expect(splitCombinedClasses('A dan B')).toEqual(['A', 'B']);
    expect(splitCombinedClasses('1A + 1B')).toEqual(['1A', '1B']);
  });

  it('matches lecturer by code first, then case/space-insensitive name (FR-M8)', () => {
    const list = [
      { kode: 'DSN001', nama: 'Dr. Budi Santoso, M.Kom.' },
      { kode: 'DSN002', nama: 'Siti Rahmawati, M.T.' },
    ];
    expect(matchDosenByCodeOrName('dsn001', list)?.kode).toBe('DSN001');
    expect(
      matchDosenByCodeOrName('  dr. budi   santoso, m.kom. ', list)?.kode,
    ).toBe('DSN001');
    expect(matchDosenByCodeOrName('Dosen Tidak Dikenal', list)).toBeNull();
  });

  it('builds and parses .xlsx by cell coordinate without external libraries (FR-M1, FR-M4)', async () => {
    const bytes = buildKaprodiTemplateXlsx();
    expect(bytes.byteLength).toBeGreaterThan(200);

    const entries = await extractZipEntries(bytes.buffer as ArrayBuffer);
    const sheet1 = entries['xl/worksheets/sheet1.xml'] ?? '';
    expect(entries['xl/styles.xml']).toContain('<styleSheet');
    expect(sheet1).toContain(
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>',
    );
    expect(sheet1).toContain('sqref="A2:A500"');
    expect(sheet1).toContain('sqref="K2:K500"');
    expect(sheet1).toContain(
      '"Ruang Kelas Biasa,Laboratorium Praktikum,Online"',
    );

    const parsedRows = await parseXlsxRowsByCoordinate(
      bytes.buffer as ArrayBuffer,
    );
    expect(parsedRows).toEqual([]);
  });

  it('decompresses large (>50KB) deflate-raw worksheet without stream backpressure deadlock', async () => {
    // Build a large worksheet XML (>55KB, 100 rows) compressed with deflate-raw (method 8) like openpyxl
    const rowsXml: string[] = [
      '<row r="1"><c r="A1" t="inlineStr"><is><t>Program Studi</t></is></c><c r="B1" t="inlineStr"><is><t>Kode Mata Kuliah</t></is></c><c r="C1" t="inlineStr"><is><t>Nama Mata Kuliah</t></is></c></row>',
    ];
    for (let r = 2; r <= 101; r++) {
      rowsXml.push(
        `<row r="${r}"><c r="A${r}" t="inlineStr"><is><t>Rekayasa Perangkat Lunak</t></is></c><c r="B${r}" t="inlineStr"><is><t>RL${100 + r}</t></is></c><c r="C${r}" t="inlineStr"><is><t>Mata Kuliah Pengujian Perangkat Lunak Ke-${r} Dengan Nama Panjang</t></is></c><c r="D${r}"><v>3</v></c><c r="E${r}"><v>5</v></c><c r="F${r}" t="inlineStr"><is><t>5A</t></is></c><c r="G${r}" t="inlineStr"><is><t>DSN001</t></is></c><c r="I${r}" t="inlineStr"><is><t>Ruang Kelas Biasa</t></is></c></row>`,
      );
    }
    const bigSheetXml = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml.join('')}</sheetData></worksheet>`;
    const rawBytes = new TextEncoder().encode(bigSheetXml);
    expect(rawBytes.byteLength).toBeGreaterThan(35000);

    // Compress using CompressionStream('deflate-raw')
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const reader = cs.readable.getReader();
    const writePromise = (async () => {
      await writer.write(rawBytes as unknown as BufferSource);
      await writer.close();
    })();
    const chunks: Uint8Array[] = [];
    let compTotal = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        compTotal += value.length;
      }
    }
    await writePromise;
    const compBytes = new Uint8Array(compTotal);
    let off = 0;
    for (const c of chunks) {
      compBytes.set(c, off);
      off += c.length;
    }

    // Wrap into a single-entry method-8 ZIP buffer for xl/worksheets/sheet1.xml
    const nameBytes = new TextEncoder().encode('xl/worksheets/sheet1.xml');
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 8, true); // method 8 = deflate-raw
    lv.setUint32(18, compBytes.length, true);
    lv.setUint32(22, rawBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    localHeader.set(nameBytes, 30);

    const zipBuf = new Uint8Array(localHeader.length + compBytes.length);
    zipBuf.set(localHeader, 0);
    zipBuf.set(compBytes, localHeader.length);

    const parsed = await parseXlsxRowsByCoordinate(
      zipBuf.buffer as ArrayBuffer,
    );
    expect(parsed).toHaveLength(100);
    expect(parsed[0]?.B).toBe('RL102');
    expect(parsed[99]?.B).toBe('RL201');
  });

  it('recalculates time slots for regular days and Friday prayer break (FR-T1..FR-T3)', () => {
    const mondaySlots = buildDayTimeSlots('SENIN', {
      durasiSks: 45,
      mulaiPagi: '07:00',
      istirahat: 60,
      mulaiPagiJumat: '07:00',
      mulaiSiangJumat: '13:00',
    });

    expect(mondaySlots[0]?.label).toBe('07:00 - 07:45');
    const breakRow = mondaySlots.find((s) => s.isBreak);
    expect(breakRow?.label).toBe('11:30 - 12:30');
    const pos7 = mondaySlots.find((s) => s.pos === 7);
    expect(pos7?.label).toBe('12:30 - 13:15');
  });

  it('recalculates morning Pos count and break window when start time, SKS duration, and break range are customized', () => {
    const customSettings = {
      durasiSks: 50,
      mulaiPagi: '08:00',
      istirahat: 90,
      istirahatMulai: '12:00',
      istirahatSelesai: '13:30',
      mulaiPagiJumat: '07:30',
      istirahatMulaiJumat: '11:30',
      mulaiSiangJumat: '13:15',
    };

    expect(getMorningMaxPos('SENIN', customSettings)).toBe(4);
    const mondaySlots = buildDayTimeSlots('SENIN', customSettings);
    const mondayBreakIdx = mondaySlots.findIndex((s) => s.isBreak);
    expect(mondayBreakIdx).toBe(4);
    expect(mondaySlots[0]?.label).toBe('08:00 - 08:50');
    expect(mondaySlots[3]?.pos).toBe(4);
    expect(mondaySlots[3]?.label).toBe('10:30 - 11:20');
    expect(mondaySlots[mondayBreakIdx]?.label).toBe('12:00 - 13:30');
    const pos5 = mondaySlots.find((s) => s.pos === 5);
    expect(pos5?.label).toBe('13:30 - 14:20');

    expect(getMorningMaxPos('JUMAT', customSettings)).toBe(4);
    const fridaySlots = buildDayTimeSlots('JUMAT', customSettings);
    const fridayBreak = fridaySlots.find((s) => s.isBreak);
    expect(fridayBreak?.label).toBe('11:30 - 13:15');
    const fridayPos5 = fridaySlots.find((s) => s.pos === 5);
    expect(fridayPos5?.label).toBe('13:15 - 14:05');
  });

  it('caps Friday slots at Pos 11 so schedule finishes at 18:00 while regular days retain Pos 12', () => {
    expect(getTotalPosForDay('SENIN')).toBe(12);
    expect(getTotalPosForDay('JUMAT')).toBe(11);

    const settings = {
      durasiSks: 50,
      mulaiPagi: '07:00',
      istirahat: 60,
      istirahatMulai: '12:00',
      istirahatSelesai: '13:00',
      mulaiPagiJumat: '07:00',
      istirahatMulaiJumat: '11:30',
      mulaiSiangJumat: '13:00',
    };

    const fridaySlots = buildDayTimeSlots('JUMAT', settings);
    const fridayPosList = fridaySlots.filter((s) => !s.isBreak);
    expect(fridayPosList).toHaveLength(11);
    expect(fridayPosList.find((s) => s.pos === 12)).toBeUndefined();
    expect(fridayPosList.find((s) => s.pos === 5)?.label).toBe('10:20 - 11:10');
    expect(fridaySlots.find((s) => s.isBreak)?.label).toBe('11:30 - 13:00');
    expect(fridayPosList.find((s) => s.pos === 6)?.label).toBe('13:00 - 13:50');
    expect(fridayPosList.find((s) => s.pos === 11)?.label).toBe(
      '17:10 - 18:00',
    );

    const mondayPosList = buildDayTimeSlots('SENIN', settings).filter(
      (s) => !s.isBreak,
    );
    expect(mondayPosList).toHaveLength(12);
    expect(mondayPosList.find((s) => s.pos === 12)).toBeDefined();
  });

  it('builds self-contained offline HTML without external URLs (FR-E3)', () => {
    const html = buildOfflineHtmlDocument(DEFAULT_RUANGAN, [], [], {
      durasiSks: 50,
      mulaiPagi: '07:00',
      istirahat: 60,
      mulaiPagiJumat: '07:00',
      mulaiSiangJumat: '13:00',
    });
    expect(html).toContain('Mind Mapping Jadwal Perkuliahan');
    expect(html).not.toContain('https://');
    expect(html).not.toContain('http://');
  });

  it('balances lecturer teaching sessions across morning (Pos 1-6) and afternoon (Pos 7-12)', () => {
    const { result } = renderHook(
      () => ({
        ...useJadwalCourses(),
        ...useJadwalCourseActions(),
        ...useJadwalGenerator(),
      }),
      {
        wrapper: ({ children }) => <JadwalProvider>{children}</JadwalProvider>,
      },
    );

    act(() => {
      result.current.clearAllCourses();
      result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'RL801',
        nama: 'Mata Kuliah Pagi/Siang 1',
        sks: 3,
        semester: '1',
        kelas: '1A',
        kodeDosen1: 'DSN001',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });
    act(() => {
      result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'RL802',
        nama: 'Mata Kuliah Pagi/Siang 2',
        sks: 3,
        semester: '3',
        kelas: '3A',
        kodeDosen1: 'DSN001',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    act(() => {
      result.current.generateSchedule();
    });

    const dsn1Courses = result.current.scheduledCourses.filter(
      (c) => c.kodeDosen1 === 'DSN001',
    );
    expect(dsn1Courses).toHaveLength(2);
    const hasMorning = dsn1Courses.some((c) => (c.segments[0]?.pos ?? 0) <= 6);
    const hasAfternoon = dsn1Courses.some(
      (c) => (c.segments[0]?.pos ?? 0) >= 7,
    );
    expect(hasMorning).toBe(true);
    expect(hasAfternoon).toBe(true);
  });

  it('supports two-choice break handling: crash (break = 1 SKS) vs split/jump after break', () => {
    const defaultSettings = {
      durasiSks: 50,
      mulaiPagi: '07:00',
      istirahat: 60,
      istirahatMulai: '12:00',
      istirahatSelesai: '13:00',
      mulaiPagiJumat: '07:00',
      istirahatMulaiJumat: '12:00',
      mulaiSiangJumat: '13:00',
    };

    const crash5Span = getSegmentVisualSpan(
      'SENIN',
      4,
      5,
      true,
      defaultSettings,
    );
    expect(crash5Span.valid).toBe(true);
    expect(
      crash5Span.occupiedSlots.map((s) => (s.isBreak ? 'BREAK' : s.pos)),
    ).toEqual([4, 5, 6, 'BREAK', 7]);
    expect(
      getSegmentTimeRange('SENIN', 4, 5, defaultSettings, true).label,
    ).toBe('09:30 - 13:50');
    expect(formatSegmentPosLabel('SENIN', 4, 5, true, defaultSettings)).toBe(
      'Pos 4–6 + Istirahat (1 SKS) + Pos 7',
    );

    const crash3Span = getSegmentVisualSpan(
      'SENIN',
      5,
      3,
      true,
      defaultSettings,
    );
    expect(crash3Span.valid).toBe(true);
    expect(
      crash3Span.occupiedSlots.map((s) => (s.isBreak ? 'BREAK' : s.pos)),
    ).toEqual([5, 6, 'BREAK']);
    expect(
      getSegmentTimeRange('SENIN', 5, 3, defaultSettings, true).label,
    ).toBe('10:20 - 13:00');

    const startOnBreakSpan = getSegmentVisualSpan(
      'SENIN',
      0,
      3,
      true,
      defaultSettings,
    );
    expect(startOnBreakSpan.valid).toBe(true);
    expect(
      startOnBreakSpan.occupiedSlots.map((s) => (s.isBreak ? 'BREAK' : s.pos)),
    ).toEqual(['BREAK', 7, 8]);
    expect(
      getSegmentTimeRange('SENIN', 0, 3, defaultSettings, true).label,
    ).toBe('12:00 - 14:40');

    const { result } = renderHook(
      () => ({
        ...useJadwalCourses(),
        ...useJadwalCourseActions(),
        ...useJadwalPlacement(),
      }),
      {
        wrapper: ({ children }) => <JadwalProvider>{children}</JadwalProvider>,
      },
    );

    act(() => {
      result.current.clearAllCourses();
      result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'RL901',
        nama: 'MK 5 SKS Tabrak',
        sks: 5,
        semester: '1',
        kelas: '1A',
        kodeDosen1: 'DSN001',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });
    act(() => {
      result.current.addManualCourse({
        prodi: 'PGSD',
        kode: 'GD902',
        nama: 'MK 3 SKS Uji Bentrok',
        sks: 3,
        semester: '1',
        kelas: '1B',
        kodeDosen1: 'DSN003',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    const mk5Id = result.current.readyCourses.find(
      (c) => c.kode === 'RL901',
    )!.id;
    const mk3Id = result.current.readyCourses.find(
      (c) => c.kode === 'GD902',
    )!.id;

    const confirm5 = result.current.validatePlacement(mk5Id, [
      { day: 'SENIN', room: 1, pos: 4, len: 5 },
    ]);
    expect(confirm5.requiresSplitConfirm).toBe(true);
    expect(confirm5.splitValid).toBe(true);
    expect(confirm5.crashValid).toBe(true);
    expect(confirm5.crashProposal).toEqual([
      { day: 'SENIN', room: 1, pos: 4, len: 5, includeBreak: true },
    ]);

    act(() => {
      const res = result.current.placeCourse(
        mk5Id,
        confirm5.crashProposal!,
        true,
      );
      expect(res.valid).toBe(true);
    });

    // Pos 7 and Break in room 1 on SENIN are now occupied, while Pos 8 is free
    const collideBreak = result.current.validatePlacement(mk3Id, [
      { day: 'SENIN', room: 1, pos: 0, len: 3, includeBreak: true },
    ]);
    expect(collideBreak.valid).toBe(false);
    expect(collideBreak.reason).toContain('Jam Istirahat');

    const collidePos7 = result.current.validatePlacement(mk3Id, [
      { day: 'SENIN', room: 1, pos: 7, len: 2 },
    ]);
    expect(collidePos7.valid).toBe(false);

    const freeAtPos8 = result.current.validatePlacement(mk3Id, [
      { day: 'SENIN', room: 1, pos: 8, len: 2 },
    ]);
    expect(freeAtPos8.valid).toBe(true);

    // Dropping 3 SKS on break row in room 2 offers both crash (12:00-14:40) and jump (Pos 7-9, 13:00-15:30)
    const confirmOnBreak = result.current.validatePlacement(mk3Id, [
      { day: 'SENIN', room: 2, pos: 0, len: 3 },
    ]);
    expect(confirmOnBreak.requiresSplitConfirm).toBe(true);
    expect(confirmOnBreak.crashValid).toBe(true);
    expect(confirmOnBreak.splitValid).toBe(true);
    expect(confirmOnBreak.splitProposal).toEqual([
      { day: 'SENIN', room: 2, pos: 7, len: 3, includeBreak: false },
    ]);
  });

  it('enforces per-day lecturer teaching windows in validation and schedule generation', () => {
    const { result } = renderHook(
      () => ({
        ...useJadwalDosen(),
        ...useJadwalCourses(),
        ...useJadwalCourseActions(),
        ...useJadwalPlacement(),
        ...useJadwalGenerator(),
      }),
      {
        wrapper: ({ children }) => <JadwalProvider>{children}</JadwalProvider>,
      },
    );

    // Rejects invalid per-day range with clear day name
    act(() => {
      const invalidRes = result.current.updateKetersediaanDosen('DSN001', {
        hari: ['SENIN', 'RABU'],
        jamPerHari: {
          SENIN: { startTime: '07:00', endTime: '12:00' },
          RABU: { startTime: '15:00', endTime: '13:00' },
        },
      });
      expect(invalidRes.ok).toBe(false);
      expect(invalidRes.error).toContain('RABU');
    });

    // Save distinct per-day hours for DSN001 & DSN002 (intersecting only on RABU 13:00-18:00)
    act(() => {
      const ok1 = result.current.updateKetersediaanDosen('DSN001', {
        hari: ['SENIN', 'RABU'],
        jamPerHari: {
          SENIN: { startTime: '07:00', endTime: '12:00' },
          RABU: { startTime: '13:00', endTime: '18:00' },
        },
      });
      expect(ok1.ok).toBe(true);

      const ok2 = result.current.updateKetersediaanDosen('DSN002', {
        hari: ['SENIN', 'RABU'],
        jamPerHari: {
          SENIN: { startTime: '13:00', endTime: '18:00' },
          RABU: { startTime: '13:00', endTime: '18:00' },
        },
      });
      expect(ok2.ok).toBe(true);

      result.current.clearAllCourses();
      result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'RL910',
        nama: 'MK Tunggal Per-Hari',
        sks: 3,
        semester: '1',
        kelas: '1A',
        kodeDosen1: 'DSN001',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    act(() => {
      result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'RL911',
        nama: 'MK Team Per-Hari',
        sks: 3,
        semester: '3',
        kelas: '3A',
        kodeDosen1: 'DSN001',
        kodeDosen2: 'DSN002',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    const singleId = result.current.readyCourses.find(
      (c) => c.kode === 'RL910',
    )!.id;

    // DSN001: SENIN allows morning (Pos 1), rejects afternoon (Pos 7); RABU rejects morning (Pos 1), allows afternoon (Pos 7)
    expect(
      result.current.validatePlacement(singleId, [
        { day: 'SENIN', room: 1, pos: 1, len: 3 },
      ]).valid,
    ).toBe(true);
    expect(
      result.current.validatePlacement(singleId, [
        { day: 'SENIN', room: 1, pos: 7, len: 3 },
      ]).valid,
    ).toBe(false);
    expect(
      result.current.validatePlacement(singleId, [
        { day: 'RABU', room: 1, pos: 1, len: 3 },
      ]).valid,
    ).toBe(false);
    expect(
      result.current.validatePlacement(singleId, [
        { day: 'RABU', room: 1, pos: 7, len: 3 },
      ]).valid,
    ).toBe(true);

    // Generator places team course on RABU afternoon (only intersecting day + window)
    act(() => {
      result.current.generateSchedule();
    });

    const teamCourse = result.current.scheduledCourses.find(
      (c) => c.kode === 'RL911',
    );
    expect(teamCourse?.segments).toHaveLength(1);
    expect(teamCourse?.segments[0]?.day).toBe('RABU');
    expect(teamCourse?.segments[0]?.pos).toBeGreaterThanOrEqual(7);
  });

  it('splits non-intersecting 2-lecturer classes (6->3+3, 5->3+2), parks N=1, and allows manual active lecturer selection', () => {
    const { result } = renderHook(
      () => ({
        ...useJadwalDosen(),
        ...useJadwalCourses(),
        ...useJadwalCourseActions(),
        ...useJadwalPlacement(),
        ...useJadwalGenerator(),
      }),
      {
        wrapper: ({ children }) => <JadwalProvider>{children}</JadwalProvider>,
      },
    );

    // DSN001: SENIN & SELASA; DSN002: RABU & KAMIS (zero intersection)
    act(() => {
      result.current.updateKetersediaanDosen('DSN001', {
        hari: ['SENIN', 'SELASA'],
        startTime: '07:00',
        endTime: '18:00',
      });
      result.current.updateKetersediaanDosen('DSN002', {
        hari: ['RABU', 'KAMIS'],
        startTime: '07:00',
        endTime: '18:00',
      });
      result.current.clearAllCourses();
    });

    // Group A: 6 classes (1A..1F)
    act(() => {
      result.current.addManualCourse({
        prodi: 'PGSD',
        kode: 'GD600',
        nama: 'Pendidikan Dasar 6 Kelas',
        sks: 2,
        semester: '1',
        kelas: 'A, B, C, D, E, F',
        kodeDosen1: 'DSN001',
        kodeDosen2: 'DSN002',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    // Group B: 5 classes (2A..2E)
    act(() => {
      result.current.addManualCourse({
        prodi: 'PGSD',
        kode: 'GD500',
        nama: 'Pendidikan Dasar 5 Kelas',
        sks: 2,
        semester: '2',
        kelas: 'A, B, C, D, E',
        kodeDosen1: 'DSN001',
        kodeDosen2: 'DSN002',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    // Group C: 1 class (3A) -> should stay parked
    act(() => {
      result.current.addManualCourse({
        prodi: 'PGSD',
        kode: 'GD100',
        nama: 'Pendidikan Dasar 1 Kelas',
        sks: 2,
        semester: '3',
        kelas: 'A',
        kodeDosen1: 'DSN001',
        kodeDosen2: 'DSN002',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    act(() => {
      result.current.generateSchedule();
    });

    // 6-class group -> 3 dosen1 (A, B, C on SENIN/SELASA) + 3 dosen2 (D, E, F on RABU/KAMIS)
    const group6 = result.current.readyCourses.filter(
      (c) => c.kode === 'GD600',
    );
    expect(group6).toHaveLength(6);
    for (const c of group6) {
      // Opsi B: both lecturers preserved on master record
      expect(c.kodeDosen1).toBe('DSN001');
      expect(c.kodeDosen2).toBe('DSN002');
      expect(c.segments).toHaveLength(1);
    }
    const g6D1 = group6.filter((c) => c.activeDosenMode === 'dosen1');
    const g6D2 = group6.filter((c) => c.activeDosenMode === 'dosen2');
    expect(g6D1.map((c) => c.kelas).sort()).toEqual(['A', 'B', 'C']);
    expect(g6D2.map((c) => c.kelas).sort()).toEqual(['D', 'E', 'F']);
    expect(
      g6D1.every((c) => ['SENIN', 'SELASA'].includes(c.segments[0]!.day)),
    ).toBe(true);
    expect(
      g6D2.every((c) => ['RABU', 'KAMIS'].includes(c.segments[0]!.day)),
    ).toBe(true);

    // 5-class group -> 3 dosen1 (A, B, C) + 2 dosen2 (D, E)
    const group5 = result.current.readyCourses.filter(
      (c) => c.kode === 'GD500',
    );
    expect(group5).toHaveLength(5);
    expect(group5.every((c) => c.segments.length === 1)).toBe(true);
    expect(
      group5
        .filter((c) => c.activeDosenMode === 'dosen1')
        .map((c) => c.kelas)
        .sort(),
    ).toEqual(['A', 'B', 'C']);
    expect(
      group5
        .filter((c) => c.activeDosenMode === 'dosen2')
        .map((c) => c.kelas)
        .sort(),
    ).toEqual(['D', 'E']);

    // 1-class group -> remains parked with activeDosenMode === 'both'
    const singleCourse = result.current.readyCourses.find(
      (c) => c.kode === 'GD100',
    )!;
    expect(singleCourse.segments).toHaveLength(0);
    expect(singleCourse.activeDosenMode).toBe('both');

    // Pick a SENIN slot not occupied by DSN001's already-scheduled classes
    const busyMondayPos = new Set<number>();
    for (const c of result.current.scheduledCourses) {
      if (c.activeDosenMode === 'dosen1') {
        for (const s of c.segments) {
          if (s.day === 'SENIN') {
            for (let p = s.pos; p < s.pos + s.len; p++) busyMondayPos.add(p);
          }
        }
      }
    }
    const freeMondayPos = [1, 3, 5, 7, 9, 11].find(
      (p) => !busyMondayPos.has(p) && !busyMondayPos.has(p + 1),
    )!;
    expect(freeMondayPos).toBeDefined();

    // Before selecting active lecturer, Monday placement is rejected (DSN002 doesn't teach Monday)
    const beforePick = result.current.validatePlacement(singleCourse.id, [
      { day: 'SENIN', room: 10, pos: freeMondayPos, len: 2 },
    ]);
    expect(beforePick.valid).toBe(false);
    expect(beforePick.reason).toContain('DSN002');

    // Selecting Dosen 1 makes that exact Monday slot valid (keeping both lecturers intact)
    act(() => {
      result.current.setCourseActiveDosenMode(singleCourse.id, 'dosen1');
    });
    const updatedSingle = result.current.readyCourses.find(
      (c) => c.id === singleCourse.id,
    )!;
    expect(updatedSingle.kodeDosen1).toBe('DSN001');
    expect(updatedSingle.kodeDosen2).toBe('DSN002');
    expect(updatedSingle.activeDosenMode).toBe('dosen1');
    expect(
      result.current.validatePlacement(singleCourse.id, [
        { day: 'SENIN', room: 10, pos: freeMondayPos, len: 2 },
      ]).valid,
    ).toBe(true);
  });

  it('supports KBK Malam Online table (19:00-21:30, 5 online rooms) with room/lecturer/cohort conflict checks', () => {
    const kbkSlots50 = buildKbkNightTimeSlots({
      durasiSks: 50,
      mulaiPagi: '07:00',
      istirahat: 60,
      mulaiPagiJumat: '07:00',
      mulaiSiangJumat: '13:00',
    });
    expect(kbkSlots50.map((s) => s.label)).toEqual([
      '19:00 - 19:50',
      '19:50 - 20:40',
      '20:40 - 21:30',
    ]);
    expect(KBK_ONLINE_ROOMS).toHaveLength(5);

    const { result } = renderHook(
      () => ({
        ...useJadwalCourses(),
        ...useJadwalCourseActions(),
        ...useJadwalPlacement(),
      }),
      {
        wrapper: ({ children }) => <JadwalProvider>{children}</JadwalProvider>,
      },
    );

    act(() => {
      result.current.clearAllCourses();
      result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'KBK01',
        nama: 'KBK Rekayasa Perangkat Lunak',
        sks: 2,
        semester: '5',
        kelas: '5A',
        kodeDosen1: 'DSN001',
        kebutuhanRuang: 'Online',
      });
    });
    act(() => {
      result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'KBK02',
        nama: 'KBK Sistem Cerdas',
        sks: 2,
        semester: '5',
        kelas: '5B',
        kodeDosen1: 'DSN001',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    const kbk1Id = result.current.readyCourses.find(
      (c) => c.kode === 'KBK01',
    )!.id;
    const kbk2Id = result.current.readyCourses.find(
      (c) => c.kode === 'KBK02',
    )!.id;

    // Placing Online course into KBK Online 1 (room 49, Pos 13/M1) succeeds even though DSN001 daytime availability is 07:00-18:00
    act(() => {
      const res = result.current.placeCourse(kbk1Id, [
        { day: 'SENIN', room: 49, pos: KBK_POS_START, len: 2 },
      ]);
      expect(res.valid).toBe(true);
    });

    const placedKbk1 = result.current.scheduledCourses.find(
      (c) => c.id === kbk1Id,
    )!;
    expect(placedKbk1.ruangDisplay).toBe('KBK-OL-1');
    expect(placedKbk1.timeDisplay).toBe('19:00 - 20:40');
    expect(placedKbk1.status).toBe('Terjadwal');

    // Same lecturer (DSN001) at same night slot in KBK Online 2 (room 50) is rejected as lecturer conflict
    const lecturerConflict = result.current.validatePlacement(kbk2Id, [
      { day: 'SENIN', room: 50, pos: KBK_POS_START, len: 2 },
    ]);
    expect(lecturerConflict.valid).toBe(false);
    expect(lecturerConflict.reason).toContain('Bentrok dosen');

    // Same lecturer on a different night (SELASA) in KBK Online 2 succeeds
    expect(
      result.current.validatePlacement(kbk2Id, [
        { day: 'SELASA', room: 50, pos: KBK_POS_START, len: 2 },
      ]).valid,
    ).toBe(true);

    // Mixing KBK room with daytime Pos or daytime room with KBK Pos is rejected
    expect(
      result.current.validatePlacement(kbk2Id, [
        { day: 'SELASA', room: 49, pos: 1, len: 2 },
      ]).valid,
    ).toBe(false);
    expect(
      result.current.validatePlacement(kbk2Id, [
        { day: 'SELASA', room: 1, pos: KBK_POS_START, len: 2 },
      ]).valid,
    ).toBe(false);
  });

  it('exports Excel (.xlsx) with frozen day/time/pos columns & room headers (D4) and no Saturday', async () => {
    const { result } = renderHook(
      () => ({
        ...useJadwalCourses(),
        ...useJadwalRooms(),
        ...useJadwalTime(),
        ...useJadwalPlacement(),
      }),
      {
        wrapper: JadwalProvider,
      },
    );

    const regularCourse = result.current.readyCourses.find(
      (c) => c.sks >= 2 && c.kebutuhanRuang !== 'Online',
    )!;
    act(() => {
      result.current.placeCourse(regularCourse.id, [
        { day: 'SENIN', room: 1, pos: 1, len: regularCourse.sks },
      ]);
    });

    const bytes = buildFullMatrixXlsx(
      result.current.rooms,
      result.current.readyCourses,
      result.current.pengaturanWaktu,
    );
    const entries = await extractZipEntries(bytes.buffer as ArrayBuffer);

    expect(entries['xl/workbook.xml']).toContain('Matriks Jadwal');
    expect(entries['xl/workbook.xml']).toContain('KBK Malam Online');
    expect(entries['xl/workbook.xml']).not.toContain('Rincian MK');
    expect(entries['xl/worksheets/sheet3.xml']).toBeUndefined();

    const sheet1 = entries['xl/worksheets/sheet1.xml'] ?? '';
    const sheet2 = entries['xl/worksheets/sheet2.xml'] ?? '';

    // Freeze panes lock HARI/JAM/Pos (cols A-C, xSplit=3) and 3 room header rows (ySplit=3) -> D4
    expect(sheet1).toContain(
      '<pane xSplit="3" ySplit="3" topLeftCell="D4" activePane="bottomRight" state="frozen"/>',
    );
    expect(sheet2).toContain(
      '<pane xSplit="3" ySplit="3" topLeftCell="D4" activePane="bottomRight" state="frozen"/>',
    );

    // Senin-Jumat only, no Sabtu
    expect(sheet1).toContain('>SENIN<');
    expect(sheet1).toContain('>JUMAT<');
    expect(sheet1).not.toContain('>SABTU<');
    expect(sheet2).not.toContain('>SABTU<');

    // Placed course appears in Sheet 1 with vertical merge
    expect(sheet1).toContain(regularCourse.kode);
    expect(sheet1).toContain(`<mergeCell ref="D4:D${3 + regularCourse.sks}"/>`);
  });

  it('assigns immutable 8-char PJMK tokens and exports filtered Daftar Mata Kuliah sorted by day & time as CSV & XLSX', async () => {
    const firstMount = renderHook(
      () => ({
        ...useJadwalCourses(),
        ...useJadwalCourseActions(),
        ...useJadwalPlacement(),
      }),
      {
        wrapper: JadwalProvider,
      },
    );

    // Add a manual course with split classes plus another afternoon course to test chronological sorting
    act(() => {
      firstMount.result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'RL998',
        nama: 'Arsitektur Enterprise',
        sks: 2,
        semester: '5',
        kelas: '5C',
        kodeDosen1: 'DSN001',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });
    act(() => {
      firstMount.result.current.addManualCourse({
        prodi: 'RPL',
        kode: 'RL999',
        nama: 'Proyek Perangkat Lunak',
        sks: 3,
        semester: '5',
        kelas: '5A, 5B',
        kodeDosen1: 'DSN001',
        kebutuhanRuang: 'Ruang Kelas Biasa',
      });
    });

    const initialCourses = firstMount.result.current.readyCourses;
    const tokenSet = new Set(initialCourses.map((c) => c.pjmkToken));
    expect(tokenSet.size).toBe(initialCourses.length);
    for (const token of tokenSet) {
      expect(token).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    }

    const tokenSnapshot = new Map(
      initialCourses.map((c) => [c.id, c.pjmkToken]),
    );

    // Place RL998 on SENIN afternoon (pos 7) and RL999 (5A) on SELASA morning (pos 1); RL301 is already SENIN pos 1; RL999 (5B) stays parked
    const rl998 = initialCourses.find((c) => c.kode === 'RL998')!;
    const rl999A = initialCourses.find(
      (c) => c.kode === 'RL999' && c.kelas === '5A',
    )!;
    const rl999B = initialCourses.find(
      (c) => c.kode === 'RL999' && c.kelas === '5B',
    )!;
    act(() => {
      firstMount.result.current.placeCourse(rl998.id, [
        { day: 'SENIN', room: 2, pos: 7, len: 2 },
      ]);
      firstMount.result.current.placeCourse(rl999A.id, [
        { day: 'SELASA', room: 1, pos: 1, len: 3 },
      ]);
    });

    for (const c of firstMount.result.current.readyCourses) {
      expect(c.pjmkToken).toBe(tokenSnapshot.get(c.id));
    }

    // Remounting reads from localStorage and preserves identical tokens
    firstMount.unmount();
    const secondMount = renderHook(() => useJadwalCourses(), {
      wrapper: JadwalProvider,
    });
    const rplCourses = secondMount.result.current.readyCourses.filter(
      (c) => c.prodi === 'RPL',
    );
    for (const c of rplCourses) {
      expect(c.pjmkToken).toBe(tokenSnapshot.get(c.id));
    }

    // Verify CSV header order (11 columns, SKS kept, Status removed) and chronological row order:
    // 1) RL301 (SENIN pos 1) -> 2) RL998 (SENIN pos 7) -> 3) RL999 5A (SELASA pos 1) -> 4) RL999 5B (unscheduled)
    const csv = buildFilteredCoursesCsv(rplCourses);
    const csvLines = csv.replace(/^\uFEFF/, '').split('\r\n');
    expect(csvLines[0]).toBe(
      'Hari;Jam;Ruang;Kode MK;Nama Mata Kuliah;SKS;Semester;Kelas;Dosen 1;Dosen 2;Token',
    );
    const exportedOrder = csvLines.slice(1).map((line) => {
      const cols = line.split(';');
      expect(cols).toHaveLength(11);
      return `${cols[0]}|${cols[3]}|${cols[7]}|${cols[10]}`;
    });
    expect(exportedOrder).toEqual([
      `SENIN|RL301|5A|${tokenSnapshot.get(1)}`,
      `SENIN|RL998|5C|${tokenSnapshot.get(rl998.id)}`,
      `SELASA|RL999|5A|${tokenSnapshot.get(rl999A.id)}`,
      `-|RL999|5B|${tokenSnapshot.get(rl999B.id)}`,
    ]);

    // Verify XLSX structure, freeze panes, autoFilter, 11 headers, chronological order, and token cell
    const xlsxBytes = buildFilteredCoursesXlsx(rplCourses, 'MK RPL');
    const entries = await extractZipEntries(xlsxBytes.buffer as ArrayBuffer);
    expect(entries['xl/workbook.xml']).toContain('name="MK RPL"');

    const sheet1 = entries['xl/worksheets/sheet1.xml'] ?? '';
    expect(sheet1).toContain(
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>',
    );
    expect(sheet1).toMatch(/<autoFilter ref="A1:K\d+"\/>/);

    const expectedHeaders = [
      'Hari',
      'Jam',
      'Ruang',
      'Kode MK',
      'Nama Mata Kuliah',
      'SKS',
      'Semester',
      'Kelas',
      'Dosen 1',
      'Dosen 2',
      'Token',
    ];
    expectedHeaders.forEach((header, idx) => {
      const col = String.fromCharCode(65 + idx);
      expect(sheet1).toContain(
        `r="${col}1" s="1" t="inlineStr"><is><t xml:space="preserve">${header}</t>`,
      );
    });
    expect(sheet1).not.toContain('>Status<');
    for (const c of rplCourses) {
      expect(sheet1).toContain(`>${c.pjmkToken}<`);
    }
    const idxRow2 = sheet1.indexOf('>RL301<');
    const idxRow3 = sheet1.indexOf('>RL998<');
    const idxRow4 = sheet1.indexOf(`>${tokenSnapshot.get(rl999A.id)}<`);
    const idxRow5 = sheet1.indexOf(`>${tokenSnapshot.get(rl999B.id)}<`);
    expect(idxRow2).toBeLessThan(idxRow3);
    expect(idxRow3).toBeLessThan(idxRow4);
    expect(idxRow4).toBeLessThan(idxRow5);
  });

  it('maps the 40 student rooms in the schedule and identifies facilities outside the timetable', () => {
    const studentRooms = buildBookableRooms(DEFAULT_RUANGAN).filter(
      (r) => !r.learningOnly && !r.organizationOnly,
    );
    expect(DEFAULT_RUANGAN).toHaveLength(48);
    const facilityOnly = [
      '20.1A.02.JURNAL',
      '20.1A.02.CAWALOKA',
      '20.1A.02.007',
      '20.1A.03.A2',
      '20.4F.01.002',
    ];
    expect(
      studentRooms
        .filter((room) => room.jadwalRoomId === undefined)
        .map((room) => room.code)
        .sort(),
    ).toEqual(facilityOnly.sort());
    const bookableRooms = studentRooms.filter(
      (room) => !facilityOnly.includes(room.code),
    );
    expect(bookableRooms).toHaveLength(40);
    for (const room of bookableRooms) {
      const scheduled = DEFAULT_RUANGAN.find(
        (candidate) => candidate.urutan === room.jadwalRoomId,
      );
      expect(scheduled).toBeDefined();
      expect([room.code, room.shortCode]).toContain(scheduled?.kode);
    }

    const { result } = renderHook(
      () => ({ ...useJadwalCourses(), ...useJadwalGenerator() }),
      {
        wrapper: ({ children }) => <JadwalProvider>{children}</JadwalProvider>,
      },
    );

    act(() => {
      result.current.generateSchedule();
    });

    for (const course of result.current.scheduledCourses) {
      for (const seg of course.segments) {
        expect(seg.room <= 37 || seg.room === 42 || seg.room === 43).toBe(true);
      }
    }
  });

  it('sorts matrix rooms by auto-generated group (B -> E -> A -> D -> F, floor 1..end) then loan rooms on the right with urutan 1..47', () => {
    const sorted = sortMatrixRooms(DEFAULT_RUANGAN);
    expect(sorted).toHaveLength(47);
    expect(sorted.some((r) => r.kode.startsWith('CBR'))).toBe(false);
    expect(sorted.map((r) => r.urutan)).toEqual(
      Array.from({ length: 47 }, (_, i) => i + 1),
    );

    expect(sorted[0]?.kode).toBe('B.02.002');
    expect(sorted[7]?.kode).toBe('B.04.000');
    expect(sorted[8]?.kode).toBe('B.04.001');
    expect(sorted[9]?.kode).toBe('B.04.002');
    expect(sorted[10]?.kode).toBe('B.04.005');
    expect(sorted[11]?.kode).toBe('B.04.006');
    expect(sorted[19]?.kode).toBe('B.05.009');
    expect(sorted[20]?.kode).toBe('20.4E.01.004');
    expect(sorted[20]?.id).toBe(27);
    expect(sorted[21]?.kode).toBe('20.4E.02.001');
    expect(sorted[22]?.kode).toBe('20.4E.02.005');
    expect(sorted[23]?.kode).toBe('20.4E.03.000');
    expect(sorted[26]?.kode).toBe('20.4E.03.003');
    expect(sorted[27]?.kode).toBe('A3.006');
    expect(sorted[28]?.kode).toBe('A3.010');
    expect(sorted[29]?.kode).toBe('A3.011');
    expect(sorted[30]?.kode).toBe('A3.012');
    expect(sorted[31]?.kode).toBe('D1.001');
    expect(sorted[36]?.kode).toBe('D1.006');
    expect(sorted[37]?.kode).toBe('F1.001');
    expect(sorted[38]?.kode).toBe('F1.003');
    expect(sorted[39]?.kode).toBe('B.01.LOBBY');
    expect(sorted[39]?.id).toBe(38);
    expect(sorted[43]?.kode).toBe('20.4E.01.000');
    expect(sorted[46]?.kode).toBe('20.4E.02.006');
  });

  it('produces identical schedule placements and parked counts regardless of course import order or course IDs', () => {
    const baseRows: ParsedCourseRow[] = [
      // Tight window cohort 1A on SENIN/KAMIS to trigger greedy tie-breaking + Pass-2 relocation + overflow
      {
        prodi: 'RPL',
        kode: 'RL101',
        nama: 'Algoritma & Pemrograman',
        sks: 4,
        semester: '1',
        kelas: '1A',
        dosen1: 'Dosen Alpha',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'RPL.xlsx',
      },
      {
        prodi: 'RPL',
        kode: 'RL102',
        nama: 'Basis Data',
        sks: 4,
        semester: '1',
        kelas: '1A',
        dosen1: 'Dosen Alpha',
        dosen2: '',
        kebutuhanRuang: 'Laboratorium Praktikum',
        sourceFile: 'RPL.xlsx',
      },
      {
        prodi: 'RPL',
        kode: 'RL103',
        nama: 'Matematika Diskrit',
        sks: 3,
        semester: '1',
        kelas: '1A',
        dosen1: 'Dosen Alpha',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'RPL.xlsx',
      },
      {
        prodi: 'RPL',
        kode: 'RL104',
        nama: 'Pengantar RPL',
        sks: 3,
        semester: '1',
        kelas: '1A',
        dosen1: 'Dosen Alpha',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'RPL.xlsx',
      },
      {
        prodi: 'RPL',
        kode: 'RL105',
        nama: 'Etika Profesi',
        sks: 3,
        semester: '1',
        kelas: '1A',
        dosen1: 'Dosen Alpha',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'RPL.xlsx',
      },
      {
        prodi: 'RPL',
        kode: 'RL106',
        nama: 'Arsitektur Komputer',
        sks: 3,
        semester: '1',
        kelas: '1A',
        dosen1: 'Dosen Alpha',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'RPL.xlsx',
      },
      // Non-intersecting team-teaching pair with 2 classes (auto-split into dosen1 / dosen2)
      {
        prodi: 'PGSD',
        kode: 'PD201',
        nama: 'Konsep Dasar IPA',
        sks: 3,
        semester: '3',
        kelas: '3A',
        dosen1: 'Dosen Beta',
        dosen2: 'Dosen Gamma',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'PGSD.xlsx',
      },
      {
        prodi: 'PGSD',
        kode: 'PD201',
        nama: 'Konsep Dasar IPA',
        sks: 3,
        semester: '3',
        kelas: '3B',
        dosen1: 'Dosen Beta',
        dosen2: 'Dosen Gamma',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'PGSD.xlsx',
      },
      // Identical-SKS ties across different lecturers & prodi
      {
        prodi: 'TEKKOM',
        kode: 'TK301',
        nama: 'Jaringan Komputer',
        sks: 3,
        semester: '5',
        kelas: '5A',
        dosen1: 'Dosen Delta',
        dosen2: '',
        kebutuhanRuang: 'Laboratorium Praktikum',
        sourceFile: 'TEKKOM.xlsx',
      },
      {
        prodi: 'TEKKOM',
        kode: 'TK302',
        nama: 'Sistem Embedded',
        sks: 3,
        semester: '5',
        kelas: '5A',
        dosen1: 'Dosen Delta',
        dosen2: '',
        kebutuhanRuang: 'Laboratorium Praktikum',
        sourceFile: 'TEKKOM.xlsx',
      },
      {
        prodi: 'PMM',
        kode: 'PM101',
        nama: 'Desain Grafis',
        sks: 2,
        semester: '1',
        kelas: '1B',
        dosen1: 'Dosen Epsilon',
        dosen2: '',
        kebutuhanRuang: 'Laboratorium Praktikum',
        sourceFile: 'PMM.xlsx',
      },
      {
        prodi: 'PMM',
        kode: 'PM102',
        nama: 'Tipografi',
        sks: 2,
        semester: '1',
        kelas: '1B',
        dosen1: 'Dosen Epsilon',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'PMM.xlsx',
      },
      {
        prodi: 'PGPAUD',
        kode: 'PA101',
        nama: 'Psikologi Perkembangan',
        sks: 2,
        semester: '1',
        kelas: '1A',
        dosen1: 'Dosen Alpha',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'PGPAUD.xlsx',
      },
      {
        prodi: 'PGPAUD',
        kode: 'PA102',
        nama: 'Metode Bercerita',
        sks: 2,
        semester: '1',
        kelas: '1A',
        dosen1: 'Dosen Delta',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'PGPAUD.xlsx',
      },
      // Non-intersecting single class (stays parked) + Online + 0 SKS
      {
        prodi: 'PGSD',
        kode: 'PD299',
        nama: 'Seminar Tematik',
        sks: 2,
        semester: '5',
        kelas: '5C',
        dosen1: 'Dosen Beta',
        dosen2: 'Dosen Gamma',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'PGSD.xlsx',
      },
      {
        prodi: 'RPL',
        kode: 'RL901',
        nama: 'Kuliah Umum Daring',
        sks: 2,
        semester: '7',
        kelas: '7A',
        dosen1: 'Dosen Epsilon',
        dosen2: '',
        kebutuhanRuang: 'Online',
        sourceFile: 'RPL.xlsx',
      },
      {
        prodi: 'RPL',
        kode: 'RL902',
        nama: 'Bimbingan Skripsi',
        sks: 0,
        semester: '7',
        kelas: '7A',
        dosen1: 'Dosen Epsilon',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'RPL.xlsx',
      },
      // Extra tied SKS courses for Lecturer Alpha to enforce overflow (> 12 Pos)
      {
        prodi: 'RPL',
        kode: 'RL107',
        nama: 'Rekayasa Kebutuhan',
        sks: 3,
        semester: '3',
        kelas: '3A',
        dosen1: 'Dosen Alpha',
        dosen2: '',
        kebutuhanRuang: 'Ruang Kelas Biasa',
        sourceFile: 'RPL.xlsx',
      },
    ];

    const runScenario = (rows: ParsedCourseRow[]) => {
      window.localStorage.clear();
      const { result } = renderHook(
        () => ({
          ...useJadwalDosen(),
          ...useJadwalCourses(),
          ...useJadwalCourseActions(),
          ...useJadwalGenerator(),
        }),
        {
          wrapper: ({ children }) => (
            <JadwalProvider>{children}</JadwalProvider>
          ),
        },
      );

      // Cold-start default lecturers must allow 07:00-18:00 immediately without reload
      const dsn1 = result.current.dosenList.find((d) => d.kode === 'DSN001');
      const dsn3 = result.current.dosenList.find((d) => d.kode === 'DSN003');
      expect(dsn1?.ketersediaan.endTime).toBe('18:00');
      expect(dsn3?.ketersediaan.endTime).toBe('18:00');

      act(() => {
        result.current.clearAllCourses();
        result.current.importCourseRows(rows, 'Batch.xlsx');
      });

      act(() => {
        const findCode = (nama: string) =>
          result.current.dosenList.find((d) => d.nama === nama)!.kode;

        // Intentional unsorted hari array + tight windows to trigger ties & overflow
        result.current.updateKetersediaanDosen(findCode('Dosen Alpha'), {
          hari: ['KAMIS', 'SENIN', 'RABU'],
          jamPerHari: {
            SENIN: { startTime: '07:00', endTime: '12:00' },
            RABU: { startTime: '07:00', endTime: '12:00' },
            KAMIS: { startTime: '07:00', endTime: '12:00' },
          },
        });
        result.current.updateKetersediaanDosen(findCode('Dosen Beta'), {
          hari: ['SELASA'],
          startTime: '07:00',
          endTime: '12:00',
        });
        result.current.updateKetersediaanDosen(findCode('Dosen Gamma'), {
          hari: ['KAMIS'],
          startTime: '13:00',
          endTime: '18:00',
        });
      });

      let audit!: ReturnType<typeof result.current.generateSchedule>;
      act(() => {
        audit = result.current.generateSchedule();
      });

      const placementByNaturalKey = new Map<
        string,
        {
          segments: Array<{
            day: string;
            room: number;
            pos: number;
            len: number;
          }>;
          parkedReason: string | null;
        }
      >();
      for (const c of result.current.readyCourses) {
        const key = `${c.prodi}|${c.kode}|${c.nama}|${c.semester}|${c.kelas}`;
        placementByNaturalKey.set(key, {
          segments: c.segments.map((s) => ({
            day: s.day,
            room: s.room,
            pos: s.pos,
            len: s.len,
          })),
          parkedReason: c.parkedReason,
        });
      }

      return { audit, placementByNaturalKey };
    };

    const forward = runScenario(baseRows);
    const reversedRows = [...baseRows].reverse();
    const reversed = runScenario(reversedRows);

    // Sanity check: dataset genuinely exercises overflow/parked & scheduled paths
    expect(forward.audit.scheduled_count).toBeGreaterThan(0);
    expect(forward.audit.parked_count).toBeGreaterThan(0);

    expect(reversed.audit.scheduled_count).toBe(forward.audit.scheduled_count);
    expect(reversed.audit.parked_count).toBe(forward.audit.parked_count);
    expect(reversed.audit.parked_breakdown).toEqual(
      forward.audit.parked_breakdown,
    );
    expect(Array.from(reversed.placementByNaturalKey.entries()).sort()).toEqual(
      Array.from(forward.placementByNaturalKey.entries()).sort(),
    );
  });
});
