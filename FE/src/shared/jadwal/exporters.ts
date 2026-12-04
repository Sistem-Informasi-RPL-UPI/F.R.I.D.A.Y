import {
  ALL_DAYS,
  buildDayTimeSlots,
  formatSemesterKelas,
  getSegmentVisualSpan,
  getTotalPosForDay,
  normalizeProdi,
  type DayName,
  type Dosen,
  type MataKuliah,
  type PengaturanWaktu,
  type Ruangan,
} from './types';

function csvEscape(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * FR-E1: CSV (UTF-8 BOM, delimiter `;`):
 * 3 baris header ruangan, isi matriks Senin–Sabtu, tabel rincian MK terjadwal dan diparkir;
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

/**
 * FR-L4: Filtered course list CSV export for Daftar Mata Kuliah page.
 */
export function buildFilteredCoursesCsv(
  courses: readonly MataKuliah[],
): string {
  const lines: string[] = [
    [
      'Kode',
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
    ].join(';'),
  ];

  for (const mk of courses) {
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
      ].join(';'),
    );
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
    <option value="ALL">Semua Hari (Senin–Sabtu)</option>
    <option value="SENIN">Senin</option>
    <option value="SELASA">Selasa</option>
    <option value="RABU">Rabu</option>
    <option value="KAMIS">Kamis</option>
    <option value="JUMAT">Jumat</option>
    <option value="SABTU">Sabtu</option>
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
