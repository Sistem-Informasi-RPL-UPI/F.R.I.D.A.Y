import { triggerBlobDownload } from '@/shared/jadwal';
import { getStatusMeta, type ItemLoanRecord } from '@/shared/item-loans/items';
import type { RoomLoanItem } from '../../organisasi';

export type ReportPeriod = 'weekly' | 'monthly';

export interface ReportPeriodRange {
  period: ReportPeriod;
  startIso: string;
  endIso: string;
  shortRangeLabel: string;
  periodLabel: string;
  fileSlug: string;
}

export interface ReportExportResult {
  count: number;
  periodLabel: string;
  shortRangeLabel: string;
  fileName: string;
}

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatShortIdDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function formatMonthId(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getReportPeriodRange(
  period: ReportPeriod,
  referenceDate: Date = new Date(),
): ReportPeriodRange {
  const base = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );

  if (period === 'weekly') {
    // ISO week: Senin (1) sampai Minggu (7)
    const dayOfWeek = base.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(base);
    monday.setDate(base.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const startIso = toLocalIsoDate(monday);
    const endIso = toLocalIsoDate(sunday);
    const shortRangeLabel = `${formatShortIdDate(startIso)} – ${formatShortIdDate(endIso)}`;

    return {
      period,
      startIso,
      endIso,
      shortRangeLabel,
      periodLabel: `Mingguan (${shortRangeLabel})`,
      fileSlug: `mingguan-${startIso}_sd_${endIso}`,
    };
  }

  const firstDay = new Date(base.getFullYear(), base.getMonth(), 1);
  const lastDay = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  const startIso = toLocalIsoDate(firstDay);
  const endIso = toLocalIsoDate(lastDay);
  const monthLabel = formatMonthId(firstDay);
  const monthSlug = `${firstDay.getFullYear()}-${String(firstDay.getMonth() + 1).padStart(2, '0')}`;

  return {
    period,
    startIso,
    endIso,
    shortRangeLabel: monthLabel,
    periodLabel: `Bulanan (${monthLabel})`,
    fileSlug: `bulanan-${monthSlug}`,
  };
}

function csvEscape(value: string | number | null | undefined): string {
  const text = String(value ?? '');
  if (/[;"\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function buildCsvDocument(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
): string {
  const lines = [
    headers.map((header) => csvEscape(header)).join(';'),
    ...rows.map((row) => row.map((cell) => csvEscape(cell)).join(';')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

function isIsoDateInRange(
  isoDate: string | null | undefined,
  startIso: string,
  endIso: string,
): boolean {
  if (!isoDate) return false;
  const normalized = isoDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return false;
  return normalized >= startIso && normalized <= endIso;
}

function rangesOverlap(
  itemStart: string | null | undefined,
  itemEnd: string | null | undefined,
  rangeStart: string,
  rangeEnd: string,
): boolean {
  const start = itemStart?.slice(0, 10) ?? '';
  const end = itemEnd?.slice(0, 10) || start;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return false;
  const effectiveEnd = /^\d{4}-\d{2}-\d{2}$/.test(end) ? end : start;
  return start <= rangeEnd && effectiveEnd >= rangeStart;
}

export function filterRoomLoansByPeriod(
  loans: readonly RoomLoanItem[],
  range: ReportPeriodRange,
): RoomLoanItem[] {
  return loans.filter((loan) => {
    const dates =
      loan.booking_dates && loan.booking_dates.length > 0
        ? loan.booking_dates
        : [loan.booking_date];
    if (
      dates.some((date) => isIsoDateInRange(date, range.startIso, range.endIso))
    ) {
      return true;
    }
    return isIsoDateInRange(loan.created_at, range.startIso, range.endIso);
  });
}

export function buildRoomLoansReportCsv(
  loans: readonly RoomLoanItem[],
  period: ReportPeriod,
  referenceDate: Date = new Date(),
): { csv: string; meta: ReportExportResult } {
  const range = getReportPeriodRange(period, referenceDate);
  const filtered = filterRoomLoansByPeriod(loans, range);
  const headers = [
    'No',
    'ID Pengajuan',
    'Nama Kegiatan',
    'Organisasi',
    'PIC',
    'No. HP PIC',
    'Tanggal Kegiatan',
    'Waktu',
    'Ruangan',
    'Gedung',
    'Jumlah Peserta',
    'Barang Dipinjam',
    'Status',
    'Tanggal Arsip',
  ];

  const rows = filtered.map((loan, index) => {
    const dates =
      loan.booking_dates && loan.booking_dates.length > 0
        ? loan.booking_dates.join(', ')
        : loan.booking_date;
    const itemSummary =
      loan.items.length > 0
        ? loan.items
            .map((item) => `${item.item_name} (${item.quantity} unit)`)
            .join(', ')
        : '-';
    return [
      index + 1,
      `#${loan.id}`,
      loan.event_name,
      loan.organization_name,
      loan.pic_name,
      loan.pic_phone ?? '-',
      dates,
      `${loan.start_time ?? '-'} - ${loan.end_time ?? '-'} WIB`,
      loan.room?.name ?? 'Barang Saja',
      loan.room?.building_name ?? '-',
      loan.attendee_count ?? '-',
      itemSummary,
      loan.status_label,
      loan.archived_at ? loan.archived_at.slice(0, 10) : '-',
    ];
  });

  const fileName = `report-peminjaman-ruangan-arsip-${range.fileSlug}.csv`;
  return {
    csv: buildCsvDocument(headers, rows),
    meta: {
      count: filtered.length,
      periodLabel: range.periodLabel,
      shortRangeLabel: range.shortRangeLabel,
      fileName,
    },
  };
}

export function exportRoomLoansReportCsv(
  loans: readonly RoomLoanItem[],
  period: ReportPeriod,
  referenceDate: Date = new Date(),
): ReportExportResult {
  const { csv, meta } = buildRoomLoansReportCsv(loans, period, referenceDate);
  if (meta.count > 0) {
    triggerBlobDownload(csv, meta.fileName, 'text/csv;charset=utf-8;');
  }
  return meta;
}

export function filterItemLoansByPeriod(
  records: readonly ItemLoanRecord[],
  range: ReportPeriodRange,
): ItemLoanRecord[] {
  return records.filter((record) =>
    rangesOverlap(
      record.tanggalPinjam,
      record.tanggalKembali,
      range.startIso,
      range.endIso,
    ),
  );
}

// Records saved before the borrower fields were renamed can still be in local storage.
type ReportLoan = ItemLoanRecord & {
  namaPeminjam?: string;
  nim?: string;
  noHp?: string;
};

export function buildItemLoansReportCsv(
  records: readonly ItemLoanRecord[],
  period: ReportPeriod,
  referenceDate: Date = new Date(),
): { csv: string; meta: ReportExportResult } {
  const range = getReportPeriodRange(period, referenceDate);
  const filtered = filterItemLoansByPeriod(records, range);
  const headers = [
    'No',
    'Kode Referensi',
    'Organisasi',
    'Penanggung Jawab',
    'NIM',
    'No. HP',
    'Nama Kegiatan',
    'Lokasi Kegiatan',
    'Nama Barang',
    'Kode Barang',
    'Jumlah Unit',
    'Tanggal Pinjam',
    'Tanggal Kembali',
    'Waktu',
    'Nomor Surat',
    'Dokumen Surat',
    'Status',
  ];

  const rows = filtered.map((record: ReportLoan, index) => [
    index + 1,
    record.referenceNo,
    record.namaOrganisasi ?? '-',
    record.namaPeminjam ?? record.borrowerName,
    record.nim ?? record.borrowerNim,
    record.noHp ?? record.contactPhone ?? '-',
    record.namaKegiatan ?? '-',
    record.lokasiKegiatan ?? '-',
    record.itemName,
    record.itemCode,
    record.quantity,
    record.tanggalPinjam,
    record.tanggalKembali,
    `${record.jamMulai} - ${record.jamSelesai} WIB`,
    record.nomorSurat ?? '-',
    record.dokumenSuratName ?? '-',
    record.statusLabel ?? getStatusMeta(record.status).label,
  ]);

  const fileName = `report-peminjaman-barang-${range.fileSlug}.csv`;
  return {
    csv: buildCsvDocument(headers, rows),
    meta: {
      count: filtered.length,
      periodLabel: range.periodLabel,
      shortRangeLabel: range.shortRangeLabel,
      fileName,
    },
  };
}

export function exportItemLoansReportCsv(
  records: readonly ItemLoanRecord[],
  period: ReportPeriod,
  referenceDate: Date = new Date(),
): ReportExportResult {
  const { csv, meta } = buildItemLoansReportCsv(records, period, referenceDate);
  if (meta.count > 0) {
    triggerBlobDownload(csv, meta.fileName, 'text/csv;charset=utf-8;');
  }
  return meta;
}
