import {
  ALL_DAYS,
  KBK_ONLINE_ROOMS,
  buildDayTimeSlots,
  buildKbkNightTimeSlots,
  formatSemesterKelas,
  getSegmentVisualSpan,
  getTotalPosForDay,
  isKbkRoom,
  normalizeProdi,
  timeToMinutes,
  type DayName,
  type Dosen,
  type MataKuliah,
  type PengaturanWaktu,
  type Ruangan,
} from './types';
import { buildZipArchive } from './xlsxHelper';

function csvEscape(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * FR-E1: CSV (UTF-8 BOM, delimiter `;`):
 * 3 baris header ruangan, isi matriks Senin–Jumat, tabel rincian MK terjadwal dan diparkir;
 * dosen ditulis `Kode Nama`, segmen terpecah ditandai `(1/2)` dan `(2/2)`.
 */
export function buildFullMatrixCsv(
  rooms: readonly Ruangan[],
  courses: readonly MataKuliah[],
  settings: PengaturanWaktu,
): string {
  const lines: string[] = [];

  // 3 rows of room headers matching MAP JADWAL GANJIL 2023-2024_kosong.xlsx
  lines.push(
    ['HARI', 'JAM', 'Pos', ...rooms.map((r) => csvEscape(r.label))].join(';'),
  );
  lines.push(['', '', '', ...rooms.map((r) => csvEscape(r.kode))].join(';'));
  lines.push(['', '', '', ...rooms.map((r) => csvEscape(r.urutan))].join(';'));

  // Build quick lookup: day|room|pos -> formatted text
  const slotMap = new Map<string, string>();
  for (const mk of courses) {
    if (mk.statusAntrean !== 'ready') continue;
    const d1 = mk.dosen1
      ? `${mk.dosen1.kode} ${mk.dosen1.nama}`
      : (mk.kodeDosen1 ?? '-');
    const d2 = mk.dosen2 ? ` / ${mk.dosen2.kode} ${mk.dosen2.nama}` : '';

    for (const seg of mk.segments) {
      const splitTag = seg.badgeLabel ? ` ${seg.badgeLabel}` : '';
      const breakTag = seg.includeBreak ? ' [Tabrak Istirahat]' : '';
      const cellText = `${mk.prodi} ${mk.semester}${mk.kelas} - ${mk.kode} ${mk.nama} (${seg.len} SKS)${splitTag}${breakTag} [${d1}${d2}]`;
      const span = getSegmentVisualSpan(
        seg.day,
        seg.pos,
        seg.len,
        Boolean(seg.includeBreak),
        settings,
      );
      for (const slotRow of span.occupiedSlots) {
        const keyPos = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
        slotMap.set(`${seg.day}|${seg.room}|${keyPos}`, cellText);
      }
    }
  }

  for (const day of ALL_DAYS) {
    const slots = buildDayTimeSlots(day, settings);
    slots.forEach((slot, idx) => {
      const dayCol = idx === 0 ? day : '';
      if (slot.isBreak) {
        const breakCells = rooms.map((r) =>
          csvEscape(slotMap.get(`${day}|${r.id}|BREAK`) ?? 'ISTIRAHAT'),
        );
        lines.push([dayCol, slot.label, 'ISTIRAHAT', ...breakCells].join(';'));
      } else {
        const rowCells = rooms.map((r) =>
          csvEscape(slotMap.get(`${day}|${r.id}|${slot.pos}`) ?? ''),
        );
        lines.push(
          [dayCol, slot.label, String(slot.pos ?? ''), ...rowCells].join(';'),
        );
      }
    });
  }

  lines.push('');
  lines.push('RINCIAN MATA KULIAH TERJADWAL DAN DIPARKIR');
  lines.push(
    [
      'Kode MK',
      'Nama Mata Kuliah',
      'Prodi',
      'Semester',
      'Kelas',
      'SKS',
      'Dosen 1',
      'Dosen 2',
      'Hari',
      'Jam',
      'Ruang',
      'Status',
      'Keterangan Parkir',
    ].join(';'),
  );

  for (const mk of courses) {
    if (mk.statusAntrean !== 'ready') continue;
    const d1 = mk.dosen1
      ? `${mk.dosen1.kode} ${mk.dosen1.nama}`
      : (mk.kodeDosen1 ?? '-');
    const d2 = mk.dosen2
      ? `${mk.dosen2.kode} ${mk.dosen2.nama}`
      : (mk.kodeDosen2 ?? '-');
    lines.push(
      [
        csvEscape(mk.kode),
        csvEscape(mk.nama),
        csvEscape(mk.prodi),
        csvEscape(mk.semester),
        csvEscape(mk.kelas),
        csvEscape(mk.sksDisplay),
        csvEscape(d1),
        csvEscape(d2),
        csvEscape(mk.hariDisplay),
        csvEscape(mk.timeDisplay),
        csvEscape(mk.ruangDisplay),
        csvEscape(mk.status),
        csvEscape(mk.parkedReason ?? ''),
      ].join(';'),
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

export const FILTERED_COURSES_EXPORT_HEADERS = [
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
] as const;

const DAY_SORT_ORDER = new Map<DayName, number>(
  ALL_DAYS.map((day, idx) => [day, idx]),
);

function getCourseSortMetrics(mk: MataKuliah): {
  dayRank: number;
  startMinutes: number;
} {
  if (mk.segments.length === 0) {
    return { dayRank: 99, startMinutes: Number.MAX_SAFE_INTEGER };
  }
  const primary = [...mk.segments].sort((a, b) => {
    const dayDiff =
      (DAY_SORT_ORDER.get(a.day) ?? 99) - (DAY_SORT_ORDER.get(b.day) ?? 99);
    if (dayDiff !== 0) return dayDiff;
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  })[0]!;
  return {
    dayRank: DAY_SORT_ORDER.get(primary.day) ?? 99,
    startMinutes: timeToMinutes(primary.startTime),
  };
}

function sortCoursesForExport(courses: readonly MataKuliah[]): MataKuliah[] {
  return [...courses].sort((a, b) => {
    const ma = getCourseSortMetrics(a);
    const mb = getCourseSortMetrics(b);
    if (ma.dayRank !== mb.dayRank) return ma.dayRank - mb.dayRank;
    if (ma.startMinutes !== mb.startMinutes) {
      return ma.startMinutes - mb.startMinutes;
    }
    const roomDiff = a.ruangDisplay.localeCompare(b.ruangDisplay);
    if (roomDiff !== 0) return roomDiff;
    const kodeDiff = a.kode.localeCompare(b.kode);
    if (kodeDiff !== 0) return kodeDiff;
    return a.kelas.localeCompare(b.kelas);
  });
}

function getFilteredCourseExportRows(
  courses: readonly MataKuliah[],
): string[][] {
  return sortCoursesForExport(courses).map((mk) => {
    const d1 = mk.dosen1
      ? `${mk.dosen1.kode} ${mk.dosen1.nama}`
      : (mk.kodeDosen1 ?? '-');
    const d2 = mk.dosen2
      ? `${mk.dosen2.kode} ${mk.dosen2.nama}`
      : (mk.kodeDosen2 ?? '-');
    return [
      mk.hariDisplay,
      mk.timeDisplay,
      mk.ruangDisplay,
      mk.kode,
      mk.nama,
      mk.sksDisplay,
      mk.semester,
      mk.kelas,
      d1,
      d2,
      mk.pjmkToken,
    ];
  });
}

/**
 * FR-L4: Filtered course list CSV export for Daftar Mata Kuliah page.
 */
export function buildFilteredCoursesCsv(
  courses: readonly MataKuliah[],
): string {
  const lines: string[] = [FILTERED_COURSES_EXPORT_HEADERS.join(';')];

  for (const row of getFilteredCourseExportRows(courses)) {
    lines.push(row.map((cell) => csvEscape(cell)).join(';'));
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function triggerBlobDownload(
  content: string | Blob,
  fileName: string,
  mimeType = 'text/csv;charset=utf-8;',
): void {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function getProdiCanvasTheme(prodi: string): {
  bg: string;
  border: string;
  text: string;
} {
  const norm = normalizeProdi(prodi).toUpperCase();
  if (norm === 'PGSD') {
    return { bg: '#DCFCE7', border: '#15803D', text: '#14532D' };
  }
  if (norm === 'PGPAUD') {
    return { bg: '#FEF3C7', border: '#B45309', text: '#78350F' };
  }
  if (norm === 'PMM') {
    return { bg: '#EDE9FE', border: '#6D28D9', text: '#4C1D95' };
  }
  if (norm === 'TEKNIK KOMPUTER') {
    return { bg: '#FFE4E6', border: '#E11D48', text: '#9F1239' };
  }
  if (norm === 'MKDU') {
    return { bg: '#E0E7FF', border: '#3730A3', text: '#312E81' };
  }
  return { bg: '#E6E8FF', border: '#2563EB', text: '#1E40AF' };
}

function drawWrappedCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;
  const lines: string[] = [];
  let current = words[0] ?? '';

  for (let i = 1; i < words.length; i++) {
    const word = words[i] ?? '';
    const test = `${current} ${word}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        for (let j = i + 1; j < words.length; j++) {
          current += ` ${words[j]}`;
        }
        break;
      }
    }
  }
  lines.push(current);

  const finalLines = lines.slice(0, maxLines);
  finalLines.forEach((line, idx) => {
    let out = line;
    if (idx === maxLines - 1 && ctx.measureText(out).width > maxWidth) {
      while (out.length > 3 && ctx.measureText(`${out}...`).width > maxWidth) {
        out = out.slice(0, -1);
      }
      out = `${out}...`;
    }
    ctx.fillText(out, x, y + idx * lineHeight);
  });

  return y + finalLines.length * lineHeight;
}

/**
 * FR-E2: PNG and JPG HD using 2x scale Canvas following active building & day filter.
 */
export function exportMatrixImage(
  format: 'png' | 'jpeg',
  rooms: readonly Ruangan[],
  days: readonly DayName[],
  courses: readonly MataKuliah[],
  settings: PengaturanWaktu,
): void {
  const scale = 2;
  const leftColsWidth = 216;
  const colWidth = 184;
  const headerHeight = 86;
  const rowHeight = 58;
  const dayBannerHeight = 32;

  type CanvasRow =
    | {
        kind: 'banner';
        day: DayName;
        totalPos: number;
        startTime: string;
        endTime: string;
        y: number;
        height: number;
      }
    | {
        kind: 'slot';
        day: DayName;
        isAltDay: boolean;
        isFirstOfDay: boolean;
        slot: ReturnType<typeof buildDayTimeSlots>[number];
        y: number;
        height: number;
      };

  const topY = 40;
  let cursorY = topY + headerHeight;
  const canvasRows: CanvasRow[] = [];

  days.forEach((day, dIdx) => {
    const isAltDay = dIdx % 2 === 1;
    const slots = buildDayTimeSlots(day, settings);
    canvasRows.push({
      kind: 'banner',
      day,
      totalPos: getTotalPosForDay(day),
      startTime: slots[0]?.startTime ?? '07:00',
      endTime: slots[slots.length - 1]?.endTime ?? '18:00',
      y: cursorY,
      height: dayBannerHeight,
    });
    cursorY += dayBannerHeight;

    slots.forEach((slot, sIdx) => {
      canvasRows.push({
        kind: 'slot',
        day,
        isAltDay,
        isFirstOfDay: sIdx === 0,
        slot,
        y: cursorY,
        height: rowHeight,
      });
      cursorY += rowHeight;
    });
  });

  const width = leftColsWidth + Math.max(1, rooms.length) * colWidth;
  const height = cursorY + 24;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.fillStyle = '#F2F7FF';
  ctx.fillRect(0, 0, width, height);

  // Title bar
  ctx.fillStyle = '#0101B7';
  ctx.fillRect(0, 0, width, topY);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(
    'MIND MAPPING JADWAL PERKULIAHAN 2023/2024 — UPI KAMPUS CIBIRU',
    16,
    25,
  );

  // Table headers (left sticky columns)
  ctx.fillStyle = '#0101B7';
  ctx.fillRect(0, topY, leftColsWidth, headerHeight);
  ctx.strokeStyle = '#DCE6F5';
  ctx.lineWidth = 1;
  ctx.strokeRect(0, topY, 74, headerHeight);
  ctx.strokeRect(74, topY, 98, headerHeight);
  ctx.strokeRect(172, topY, 44, headerHeight);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('HARI', 18, topY + 47);
  ctx.fillText('JAM', 108, topY + 47);
  ctx.fillText('Pos', 183, topY + 47);

  rooms.forEach((room, idx) => {
    const x = leftColsWidth + idx * colWidth;
    ctx.fillStyle = '#0101B7';
    ctx.fillRect(x, topY, colWidth - 1, 30);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(room.label.slice(0, 26), x + 8, topY + 19);

    ctx.fillStyle = '#F8FAFF';
    ctx.fillRect(x, topY + 30, colWidth - 1, 30);
    ctx.fillStyle = '#0B2239';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(room.kode, x + 8, topY + 49);

    ctx.fillStyle = '#F2F7FF';
    ctx.fillRect(x, topY + 60, colWidth - 1, 26);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(String(room.urutan), x + 8, topY + 77);
  });

  // Lookup segments
  const segLookup = new Map<
    string,
    { mk: MataKuliah; len: number; badge: string | null; includeBreak: boolean }
  >();
  for (const mk of courses) {
    if (mk.statusAntrean !== 'ready') continue;
    for (const seg of mk.segments) {
      const posKey = seg.pos === 0 ? 'BREAK' : String(seg.pos);
      segLookup.set(`${seg.day}|${seg.room}|${posKey}`, {
        mk,
        len: seg.len,
        badge: seg.badgeLabel,
        includeBreak: Boolean(seg.includeBreak),
      });
    }
  }

  // First pass: draw row backgrounds, grid borders, left columns, break rows, and day banners
  for (const row of canvasRows) {
    if (row.kind === 'banner') {
      ctx.fillStyle = '#0B2239';
      ctx.fillRect(0, row.y, width, row.height);
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(0, row.y, width, 3);
      ctx.fillRect(leftColsWidth - 2, row.y, 2, row.height);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`HARI ${row.day}`, 14, row.y + 21);
      ctx.fillText(
        `HARI ${row.day} • Pos 1–${row.totalPos} (${row.startTime} – ${row.endTime})`,
        leftColsWidth + 14,
        row.y + 21,
      );
      continue;
    }

    const { y, height: rH, slot, day, isAltDay, isFirstOfDay } = row;
    if (slot.isBreak) {
      ctx.fillStyle = '#FFF6DB';
      ctx.fillRect(0, y, width, rH);
      ctx.strokeStyle = '#DCE6F5';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, y, 74, rH);
      ctx.strokeRect(74, y, 98, rH);
      ctx.strokeRect(172, y, 44, rH);
      ctx.strokeRect(leftColsWidth, y, width - leftColsWidth, rH);

      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(day, 12, y + 32);

      ctx.fillStyle = '#B45309';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(slot.label, 84, y + 32);
      ctx.fillText('-', 191, y + 32);

      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`JAM ISTIRAHAT (${slot.label})`, leftColsWidth + 20, y + 32);
      continue;
    }

    // Left sticky columns background
    ctx.fillStyle = isAltDay ? '#F1F5F9' : '#FFFFFF';
    ctx.fillRect(0, y, leftColsWidth, rH);
    ctx.strokeStyle = '#DCE6F5';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, y, 74, rH);
    ctx.strokeRect(74, y, 98, rH);
    ctx.strokeRect(172, y, 44, rH);

    // Day badge in first column
    if (isFirstOfDay) {
      ctx.fillStyle = '#0101B7';
      ctx.fillRect(10, y + 19, 54, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(day, 16, y + 31);
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(day, 14, y + 32);
    }

    ctx.fillStyle = '#0B2239';
    ctx.font = '10px sans-serif';
    ctx.fillText(slot.label, 84, y + 32);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(String(slot.pos ?? ''), 188, y + 32);

    // Empty room cells background & grid lines
    rooms.forEach((_, cIdx) => {
      const x = leftColsWidth + cIdx * colWidth;
      ctx.fillStyle = isAltDay ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(x, y, colWidth, rH);
      ctx.strokeStyle = '#DCE6F5';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, colWidth, rH);
    });
  }

  // Second pass: draw merged multi-SKS course cards on top of grid cells
  for (const row of canvasRows) {
    if (row.kind !== 'slot') continue;
    const { y, height: rH, day, slot } = row;
    const posKey = slot.isBreak ? 'BREAK' : String(slot.pos);

    rooms.forEach((room, cIdx) => {
      const hit = segLookup.get(`${day}|${room.id}|${posKey}`);
      if (!hit) return;

      const x = leftColsWidth + cIdx * colWidth;
      const cardX = x + 2;
      const cardY = y + 2;
      const cardW = colWidth - 4;
      const cardH = hit.len * rH - 4;
      const theme = getProdiCanvasTheme(hit.mk.prodi);

      // Card background
      ctx.fillStyle = theme.bg;
      ctx.fillRect(cardX, cardY, cardW, cardH);

      // Full 2px border around card
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(cardX + 1, cardY + 1, cardW - 2, cardH - 2);

      // Thick 6px left accent bar
      ctx.fillStyle = theme.border;
      ctx.fillRect(cardX, cardY, 6, cardH);

      // Clip text inside card bounds
      ctx.save();
      ctx.beginPath();
      ctx.rect(cardX + 8, cardY + 4, cardW - 14, cardH - 8);
      ctx.clip();

      const textX = cardX + 11;
      const maxTextW = cardW - 18;
      let textY = cardY + 16;

      // Line 1: KODE • SEMESTER+KELAS (X SKS)
      ctx.fillStyle = theme.text;
      ctx.font = 'bold 11px sans-serif';
      const semKelas = formatSemesterKelas(hit.mk.semester, hit.mk.kelas);
      const badgeSuffix = hit.badge ? ` ${hit.badge} Terpisah` : '';
      const breakSuffix = hit.includeBreak ? ' • Tabrak Istirahat' : '';
      const headerLine = `${hit.mk.kode} • ${semKelas} (${hit.len} SKS)${badgeSuffix}${breakSuffix}`;
      textY = drawWrappedCanvasText(
        ctx,
        headerLine,
        textX,
        textY,
        maxTextW,
        14,
        1,
      );

      // Line 2: Course Name
      ctx.fillStyle = theme.text;
      ctx.font = '600 10.5px sans-serif';
      textY = drawWrappedCanvasText(
        ctx,
        hit.mk.nama,
        textX,
        textY + 2,
        maxTextW,
        13,
        hit.len >= 3 ? 3 : 2,
      );

      // Line 3: Lecturer Name
      const d1 =
        hit.mk.dosen1?.nama ??
        hit.mk.dosen1?.display ??
        hit.mk.kodeDosen1 ??
        '-';
      const d2 = hit.mk.dosen2
        ? ` / ${hit.mk.dosen2.nama || hit.mk.dosen2.display}`
        : '';
      ctx.fillStyle = '#4B5563';
      ctx.font = '10px sans-serif';
      drawWrappedCanvasText(
        ctx,
        `${d1}${d2}`,
        textX,
        textY + 3,
        maxTextW,
        12.5,
        hit.len >= 3 ? 3 : 2,
      );

      ctx.restore();
    });
  }

  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';
  const dataUrl = canvas.toDataURL(mime, 0.95);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `Matriks_Jadwal_2023_2024.${ext}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * FR-E3: Self-contained offline HTML without any external CDN or http/https links.
 */
export function buildOfflineHtmlDocument(
  rooms: readonly Ruangan[],
  courses: readonly MataKuliah[],
  lecturers: readonly Dosen[],
  settings: PengaturanWaktu,
): string {
  const payload = JSON.stringify({
    rooms,
    courses: courses.filter((c) => c.statusAntrean === 'ready'),
    lecturers,
    days: ALL_DAYS.map((d) => ({
      day: d,
      slots: buildDayTimeSlots(d, settings),
    })),
    settings,
  });

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Mind Mapping Jadwal Perkuliahan 2023/2024 — UPI Kampus Cibiru (Offline)</title>
<style>
  :root {
    --primary: #0101B7;
    --secondary: #8DCCF1;
    --accent: #FFD166;
    --neutral: #F2F7FF;
    --surface: #FFFFFF;
    --ink: #0B2239;
    --border: #DCE6F5;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--neutral); color: var(--ink); padding: 16px; }
  header { background: var(--primary); color: #fff; padding: 16px 20px; border-radius: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
  h1 { margin: 0; font-size: 20px; }
  .toolbar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  button, select, input { padding: 8px 12px; border-radius: 8px; border: 1px solid var(--border); font-size: 13px; background: #fff; }
  button.active { background: var(--primary); color: #fff; border-color: var(--primary); font-weight: 700; }
  .scroll { overflow: auto; max-height: 78vh; background: #fff; border: 1px solid var(--border); border-radius: 12px; }
  table { border-collapse: separate; border-spacing: 0; width: max-content; min-width: 100%; font-size: 12px; }
  th, td { border-right: 1px solid var(--border); border-bottom: 1px solid var(--border); padding: 6px 8px; vertical-align: top; }
  thead tr:nth-child(1) th { position: sticky; top: 0; background: var(--primary); color: #fff; z-index: 10; }
  thead tr:nth-child(2) th { position: sticky; top: 29px; background: #E6E8FF; color: var(--ink); z-index: 10; }
  thead tr:nth-child(3) th { position: sticky; top: 58px; background: var(--neutral); color: #475569; z-index: 10; }
  .break-row td { background: #FFF6DB; color: #B45309; font-weight: 700; text-align: center; }
  .card { padding: 7px 9px; border-radius: 3px; border: 2px solid var(--primary); border-left: 6px solid var(--primary); background: #E6E8FF; color: #1E40AF; box-sizing: border-box; }
  .card--PGSD { background: #DCFCE7; border-color: #15803D; border-left-color: #15803D; color: #14532D; }
  .card--PGPAUD { background: #FEF3C7; border-color: #B45309; border-left-color: #B45309; color: #78350F; }
  .card--RPL { background: #E6E8FF; border-color: #2563EB; border-left-color: #2563EB; color: #1E40AF; }
  .card--PMM { background: #EDE9FE; border-color: #6D28D9; border-left-color: #6D28D9; color: #4C1D95; }
  .card--TEKKOM { background: #FFE4E6; border-color: #E11D48; border-left-color: #E11D48; color: #9F1239; }
  .card--MKDU { background: #E0E7FF; border-color: #3730A3; border-left-color: #3730A3; color: #312E81; }
</style>
</head>
<body>
<header>
  <div>
    <h1>Mind Mapping Jadwal Perkuliahan 2023/2024 — UPI Kampus Cibiru</h1>
    <div style="font-size:12px;opacity:0.9;">Mode Offline Mandiri • Durasi SKS: ${settings.durasiSks} menit</div>
  </div>
  <div id="summary-badge" style="font-size:13px;font-weight:700;"></div>
</header>
<div class="toolbar">
  <select id="day-filter">
    <option value="ALL">Semua Hari (Senin–Jumat)</option>
    <option value="SENIN">Senin</option>
    <option value="SELASA">Selasa</option>
    <option value="RABU">Rabu</option>
    <option value="KAMIS">Kamis</option>
    <option value="JUMAT">Jumat</option>
  </select>
  <select id="building-filter">
    <option value="ALL">Semua 37 Ruangan</option>
    <option value="Gedung B">Gedung B (1–18)</option>
    <option value="Gedung E">Gedung E (19–22)</option>
    <option value="Smart Class & Lab">Smart Class & Lab (23–37)</option>
  </select>
  <input id="search-input" type="search" placeholder="Cari MK / Kode / Dosen / Kelas..." />
</div>
<div class="scroll">
  <table id="matrix-table"></table>
</div>
<script>
const DATASET = ${payload};
function prodiKey(p) {
  const u = (p || '').toUpperCase();
  if (u.includes('KOMPUTER') || u.includes('TEKKOM')) return 'TEKKOM';
  if (u === 'PGSD' || u === 'PGPAUD' || u === 'RPL' || u === 'PMM' || u === 'MKDU') return u;
  return 'RPL';
}
function render() {
  const dayFilter = document.getElementById('day-filter').value;
  const bFilter = document.getElementById('building-filter').value;
  const q = (document.getElementById('search-input').value || '').toLowerCase();
  const rooms = DATASET.rooms.filter(r => bFilter === 'ALL' || r.gedung === bFilter);
  const days = DATASET.days.filter(d => dayFilter === 'ALL' || d.day === dayFilter);
  const daysByName = {};
  DATASET.days.forEach(d => { daysByName[d.day] = d; });
  const slotMap = {};
  let scheduledCount = 0;
  DATASET.courses.forEach(mk => {
    if (mk.segments && mk.segments.length > 0) scheduledCount++;
    (mk.segments || []).forEach(seg => {
      const text = [mk.kode, mk.nama, mk.prodi, mk.kelas, mk.kodeDosen1, mk.kodeDosen2, mk.dosen1 && mk.dosen1.nama, mk.dosen2 && mk.dosen2.nama].join(' ').toLowerCase();
      if (q && !text.includes(q)) return;
      const dayObj = daysByName[seg.day];
      if (!dayObj || !dayObj.slots) return;
      const startIdx = dayObj.slots.findIndex(sl => seg.pos === 0 ? sl.isBreak : sl.pos === seg.pos);
      if (startIdx < 0) return;
      for (let i = 0; i < seg.len; i++) {
        const sl = dayObj.slots[startIdx + i];
        if (!sl) break;
        const posKey = sl.isBreak ? 'BREAK' : String(sl.pos);
        slotMap[seg.day + '|' + seg.room + '|' + posKey] = { mk, seg, isStart: i === 0 };
      }
    });
  });
  document.getElementById('summary-badge').textContent = 'Terjadwal: ' + scheduledCount + ' / ' + DATASET.courses.length + ' MK';
  let html = '<thead>';
  html += '<tr><th>HARI</th><th>JAM</th><th>Pos</th>' + rooms.map(r => '<th>' + r.label + '</th>').join('') + '</tr>';
  html += '<tr><th></th><th></th><th></th>' + rooms.map(r => '<th>' + r.kode + '</th>').join('') + '</tr>';
  html += '<tr><th></th><th></th><th></th>' + rooms.map(r => '<th>' + r.urutan + '</th>').join('') + '</tr>';
  html += '</thead><tbody>';
  function renderCardTd(hit) {
    const d1 = hit.mk.dosen1 ? (hit.mk.dosen1.nama || hit.mk.dosen1.kode) : (hit.mk.kodeDosen1 || '-');
    const d2 = hit.mk.dosen2 ? ' / ' + (hit.mk.dosen2.nama || hit.mk.dosen2.kode) : '';
    const badge = hit.seg.badgeLabel ? ' ' + hit.seg.badgeLabel + ' Terpisah' : '';
    const breakTag = hit.seg.includeBreak ? ' • Tabrak Istirahat' : '';
    return '<td rowspan="' + hit.seg.len + '" style="padding:2px;text-align:left;"><div class="card card--' + prodiKey(hit.mk.prodi) + '" style="height:' + (hit.seg.len * 48 - 4) + 'px;min-height:' + (hit.seg.len * 48 - 4) + 'px;display:flex;flex-direction:column;justify-content:flex-start;gap:3px;"><div style="font-weight:800;">' + hit.mk.kode + ' • ' + hit.mk.semester + hit.mk.kelas + ' (' + hit.seg.len + ' SKS)' + badge + breakTag + '</div><div style="font-weight:600;">' + hit.mk.nama + '</div><div style="font-size:11px;color:#4B5563;">' + d1 + d2 + '</div></div></td>';
  }
  days.forEach(d => {
    d.slots.forEach((s, idx) => {
      if (s.isBreak) {
        html += '<tr class="break-row"><td>' + (idx === 0 ? d.day : '') + '</td><td>' + s.label + '</td><td>-</td>';
        rooms.forEach(r => {
          const hit = slotMap[d.day + '|' + r.id + '|BREAK'];
          if (!hit) {
            html += '<td style="font-size:10px;opacity:0.75;">ISTIRAHAT</td>';
          } else if (hit.isStart) {
            html += renderCardTd(hit);
          }
        });
        html += '</tr>';
      } else {
        html += '<tr><td><strong>' + (idx === 0 ? d.day : '') + '</strong></td><td>' + s.label + '</td><td>' + s.pos + '</td>';
        rooms.forEach(r => {
          const hit = slotMap[d.day + '|' + r.id + '|' + s.pos];
          if (!hit) {
            html += '<td></td>';
          } else if (hit.isStart) {
            html += renderCardTd(hit);
          }
        });
        html += '</tr>';
      }
    });
  });
  html += '</tbody>';
  document.getElementById('matrix-table').innerHTML = html;
}
document.getElementById('day-filter').addEventListener('change', render);
document.getElementById('building-filter').addEventListener('change', render);
document.getElementById('search-input').addEventListener('input', render);
render();
</script>
</body>
</html>`;
}

function escapeXmlForXlsx(value: string): string {
  let cleaned = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    // Keep tab (9), LF (10), CR (13), and printable chars (>= 32)
    if (code === 9 || code === 10 || code === 13 || code >= 32) {
      cleaned += value[i];
    }
  }
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(col1Based: number): string {
  let n = col1Based;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function getProdiXlsxStyleIndex(prodi: string): number {
  const norm = normalizeProdi(prodi).toUpperCase();
  if (norm === 'PGSD') return 8;
  if (norm === 'PGPAUD') return 9;
  if (norm === 'PMM') return 10;
  if (norm === 'TEKNIK KOMPUTER') return 11;
  if (norm === 'MKDU') return 12;
  return 13; // RPL & fallback
}

function inlineStrCell(ref: string, styleIdx: number, text: string): string {
  return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escapeXmlForXlsx(text)}</t></is></c>`;
}

function emptyStyledCell(ref: string, styleIdx: number): string {
  return `<c r="${ref}" s="${styleIdx}"/>`;
}

function buildXlsxStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="10">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="9"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF14532D"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF78350F"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF4C1D95"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF9F1239"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF312E81"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF1E40AF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="14">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF334155"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E1B4B"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEDE9FE"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFE4E6"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE0E7FF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE6E8FF"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="15">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="5" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="6" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="7" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="8" fillId="12" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="9" fillId="13" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
}

interface XlsxSlotHit {
  isStart: boolean;
  rowSpan: number;
  text: string;
  styleIdx: number;
}

function buildMatrixWorksheetXml(options: {
  rooms: readonly Ruangan[];
  courses: readonly MataKuliah[];
  settings: PengaturanWaktu;
  isKbk: boolean;
  tabSelected: boolean;
}): string {
  const { rooms, courses, settings, isKbk, tabSelected } = options;

  const slotMap = new Map<string, XlsxSlotHit>();
  for (const mk of courses) {
    if (mk.statusAntrean !== 'ready') continue;
    const d1 = mk.dosen1
      ? `${mk.dosen1.kode} ${mk.dosen1.nama}`
      : (mk.kodeDosen1 ?? '-');
    const d2 = mk.dosen2 ? ` / ${mk.dosen2.kode} ${mk.dosen2.nama}` : '';
    const styleIdx = getProdiXlsxStyleIndex(mk.prodi);

    for (const seg of mk.segments) {
      if (isKbk !== isKbkRoom(seg.room)) continue;
      const splitTag = seg.badgeLabel ? ` ${seg.badgeLabel}` : '';
      const breakTag = seg.includeBreak ? ' [Tabrak Istirahat]' : '';
      const sksText = `${seg.len} SKS${splitTag}${breakTag}`;
      const cellText = `${mk.prodi} ${formatSemesterKelas(mk.semester, mk.kelas)}\n${mk.kode} - ${mk.nama}\n${d1}${d2}\n(${sksText})`;

      if (isKbk) {
        for (let offset = 0; offset < seg.len; offset++) {
          const p = seg.pos + offset;
          slotMap.set(`${seg.day}|${seg.room}|${p}`, {
            isStart: offset === 0,
            rowSpan: seg.len,
            text: cellText,
            styleIdx,
          });
        }
      } else {
        const span = getSegmentVisualSpan(
          seg.day,
          seg.pos,
          seg.len,
          Boolean(seg.includeBreak),
          settings,
        );
        span.occupiedSlots.forEach((slotRow, idx) => {
          const keyPos = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
          slotMap.set(`${seg.day}|${seg.room}|${keyPos}`, {
            isStart: idx === 0,
            rowSpan: span.occupiedSlots.length,
            text: cellText,
            styleIdx,
          });
        });
      }
    }
  }

  const headStyle1 = isKbk ? 4 : 1;
  const headStyle2 = isKbk ? 4 : 2;
  const headStyle3 = isKbk ? 4 : 3;

  const merges: string[] = ['A1:A3', 'B1:B3', 'C1:C3'];
  const rowsXml: string[] = [];

  // Row 1: HARI, JAM / JAM MALAM, Pos, Room Labels
  const r1Cells: string[] = [
    inlineStrCell('A1', headStyle1, 'HARI'),
    inlineStrCell('B1', headStyle1, isKbk ? 'JAM MALAM' : 'JAM'),
    inlineStrCell('C1', headStyle1, 'Pos'),
  ];
  // Row 2: Room Codes
  const r2Cells: string[] = [
    emptyStyledCell('A2', headStyle1),
    emptyStyledCell('B2', headStyle1),
    emptyStyledCell('C2', headStyle1),
  ];
  // Row 3: Room Order Numbers
  const r3Cells: string[] = [
    emptyStyledCell('A3', headStyle1),
    emptyStyledCell('B3', headStyle1),
    emptyStyledCell('C3', headStyle1),
  ];

  rooms.forEach((room, idx) => {
    const colLetter = colIndexToLetter(4 + idx);
    r1Cells.push(inlineStrCell(`${colLetter}1`, headStyle1, room.label));
    r2Cells.push(inlineStrCell(`${colLetter}2`, headStyle2, room.kode));
    r3Cells.push(
      inlineStrCell(
        `${colLetter}3`,
        headStyle3,
        isKbk ? `Online #${idx + 1}` : String(room.urutan),
      ),
    );
  });

  rowsXml.push(`<row r="1" ht="24" customHeight="1">${r1Cells.join('')}</row>`);
  rowsXml.push(`<row r="2" ht="20" customHeight="1">${r2Cells.join('')}</row>`);
  rowsXml.push(`<row r="3" ht="18" customHeight="1">${r3Cells.join('')}</row>`);

  let currentRow = 4;
  const kbkSlots = isKbk ? buildKbkNightTimeSlots(settings) : [];

  for (const day of ALL_DAYS) {
    const slots = isKbk ? kbkSlots : buildDayTimeSlots(day, settings);
    const dayStartRow = currentRow;
    const dayEndRow = currentRow + slots.length - 1;
    if (slots.length > 1) {
      merges.push(`A${dayStartRow}:A${dayEndRow}`);
    }

    slots.forEach((slot, idx) => {
      const rowNum = currentRow;
      const cells: string[] = [];

      // Col A: HARI
      cells.push(
        idx === 0
          ? inlineStrCell(`A${rowNum}`, 5, day)
          : emptyStyledCell(`A${rowNum}`, 5),
      );
      // Col B: JAM
      cells.push(inlineStrCell(`B${rowNum}`, slot.isBreak ? 7 : 6, slot.label));
      // Col C: Pos
      const posLabel = slot.isBreak
        ? 'ISTIRAHAT'
        : isKbk
          ? `M${idx + 1}`
          : String(slot.pos ?? '');
      cells.push(inlineStrCell(`C${rowNum}`, slot.isBreak ? 7 : 6, posLabel));

      // Col D+: Rooms
      rooms.forEach((room, rIdx) => {
        const colLetter = colIndexToLetter(4 + rIdx);
        const ref = `${colLetter}${rowNum}`;
        const keyPos = slot.isBreak ? 'BREAK' : String(slot.pos);
        const hit = slotMap.get(`${day}|${room.id}|${keyPos}`);

        if (hit) {
          if (hit.isStart) {
            cells.push(inlineStrCell(ref, hit.styleIdx, hit.text));
            const mergeEnd = Math.min(dayEndRow, rowNum + hit.rowSpan - 1);
            if (mergeEnd > rowNum) {
              merges.push(`${colLetter}${rowNum}:${colLetter}${mergeEnd}`);
            }
          } else {
            cells.push(emptyStyledCell(ref, hit.styleIdx));
          }
        } else if (slot.isBreak) {
          cells.push(inlineStrCell(ref, 7, 'ISTIRAHAT'));
        } else {
          cells.push(emptyStyledCell(ref, 0));
        }
      });

      const rowHeight = slot.isBreak ? 24 : 46;
      rowsXml.push(
        `<row r="${rowNum}" ht="${rowHeight}" customHeight="1">${cells.join('')}</row>`,
      );
      currentRow += 1;
    });
  }

  const colsXml = [
    '<col min="1" max="1" width="12" customWidth="1"/>',
    '<col min="2" max="2" width="15" customWidth="1"/>',
    '<col min="3" max="3" width="11" customWidth="1"/>',
    `<col min="4" max="${3 + rooms.length}" width="${isKbk ? 30 : 25}" customWidth="1"/>`,
  ].join('');

  const mergeXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges
          .map((m) => `<mergeCell ref="${m}"/>`)
          .join('')}</mergeCells>`
      : '';

  const tabSelectedAttr = tabSelected ? ' tabSelected="1"' : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView${tabSelectedAttr} workbookViewId="0">
      <pane xSplit="3" ySplit="3" topLeftCell="D4" activePane="bottomRight" state="frozen"/>
      <selection pane="topRight"/>
      <selection pane="bottomLeft"/>
      <selection pane="bottomRight" activeCell="D4" sqref="D4"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml.join('')}</sheetData>
  ${mergeXml}
</worksheet>`;
}

/**
 * Ekspor Excel (.xlsx) 2 sheet dengan Freeze Panes:
 * - Sheet 1 (Matriks Jadwal): Kolom HARI, JAM, Pos (A–C) dan 3 baris header ruangan (1–3) di-freeze (D4),
 *   sehingga hanya area sel mata kuliah yang ikut ter-scroll.
 * - Sheet 2 (KBK Malam Online): Kolom HARI, JAM MALAM, Pos (A–C) dan 3 baris header ruang online (1–3) di-freeze (D4).
 */
export function buildFullMatrixXlsx(
  rooms: readonly Ruangan[],
  courses: readonly MataKuliah[],
  settings: PengaturanWaktu,
): Uint8Array {
  const sheet1Xml = buildMatrixWorksheetXml({
    rooms,
    courses,
    settings,
    isKbk: false,
    tabSelected: true,
  });

  const sheet2Xml = buildMatrixWorksheetXml({
    rooms: KBK_ONLINE_ROOMS,
    courses,
    settings,
    isKbk: true,
    tabSelected: false,
  });

  const stylesXml = buildXlsxStylesXml();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Matriks Jadwal" sheetId="1" r:id="rId1"/>
    <sheet name="KBK Malam Online" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildZipArchive([
    { path: '[Content_Types].xml', content: contentTypesXml },
    { path: '_rels/.rels', content: rootRelsXml },
    { path: 'xl/workbook.xml', content: workbookXml },
    { path: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { path: 'xl/styles.xml', content: stylesXml },
    { path: 'xl/worksheets/sheet1.xml', content: sheet1Xml },
    { path: 'xl/worksheets/sheet2.xml', content: sheet2Xml },
  ]);
}

function sanitizeSheetTitle(raw: string): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, ' ').trim();
  return (cleaned || 'Daftar Mata Kuliah').slice(0, 31);
}

/**
 * Ekspor Excel (.xlsx) untuk halaman Daftar Mata Kuliah (per filter Prodi/Semester/Ruangan)
 * dengan 11 kolom: Hari, Jam, Ruang, Kode MK, Nama Mata Kuliah, SKS, Semester, Kelas, Dosen 1, Dosen 2, Token.
 * Header baris 1 di-freeze (A2) dan mendukung AutoFilter di Excel & Google Sheets.
 */
export function buildFilteredCoursesXlsx(
  courses: readonly MataKuliah[],
  sheetTitle = 'Daftar Mata Kuliah',
): Uint8Array {
  const safeTitle = sanitizeSheetTitle(sheetTitle);
  const exportRows = getFilteredCourseExportRows(courses);
  const rowsXml: string[] = [];

  const headerCells = FILTERED_COURSES_EXPORT_HEADERS.map((h, idx) =>
    inlineStrCell(`${colIndexToLetter(idx + 1)}1`, 1, h),
  );
  rowsXml.push(
    `<row r="1" ht="24" customHeight="1">${headerCells.join('')}</row>`,
  );

  let rowNum = 2;
  const tokenColIdx = FILTERED_COURSES_EXPORT_HEADERS.length - 1;
  for (const row of exportRows) {
    const cells = row.map((val, idx) =>
      inlineStrCell(
        `${colIndexToLetter(idx + 1)}${rowNum}`,
        idx === tokenColIdx ? 6 : 14,
        val,
      ),
    );
    rowsXml.push(`<row r="${rowNum}">${cells.join('')}</row>`);
    rowNum += 1;
  }

  const lastRow = Math.max(1, rowNum - 1);
  const lastColLetter = colIndexToLetter(
    FILTERED_COURSES_EXPORT_HEADERS.length,
  );
  const colWidths = [12, 18, 16, 12, 34, 9, 10, 10, 28, 28, 14];
  const colsXml = colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`,
    )
    .join('');

  const sheet1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView tabSelected="1" workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
      <selection pane="bottomLeft" activeCell="A2" sqref="A2"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml.join('')}</sheetData>
  <autoFilter ref="A1:${lastColLetter}${lastRow}"/>
</worksheet>`;

  const stylesXml = buildXlsxStylesXml();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXmlForXlsx(safeTitle)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildZipArchive([
    { path: '[Content_Types].xml', content: contentTypesXml },
    { path: '_rels/.rels', content: rootRelsXml },
    { path: 'xl/workbook.xml', content: workbookXml },
    { path: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { path: 'xl/styles.xml', content: stylesXml },
    { path: 'xl/worksheets/sheet1.xml', content: sheet1Xml },
  ]);
}
