import { formatIsoDateId } from '../../../shared/campus-map';
import type { BadgeTone } from '../../../shared/ui';
import type {
  ExecutionStatus,
  RoomLoanItem,
  RoomLoanStatus,
} from '../api/organisasiApi';

export const MIN_UPLOAD_SIZE_BYTES = 150 * 1024; // 150 KB
export const MAX_UPLOAD_SIZE_BYTES = 1024 * 1024; // 1 MB

export function formatRoomLoanDates(
  loan: Pick<RoomLoanItem, 'booking_date' | 'booking_dates'>,
): string {
  return (loan.booking_dates ?? [loan.booking_date])
    .map(formatIsoDateId)
    .join(' · ');
}

const ALLOWED_EXTENSIONS = new Set(['pdf']);
const ALLOWED_MIME_TYPES = new Set(['application/pdf']);

export function getRoomLoanStatusMeta(status: RoomLoanStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'awaiting_final_document':
      return { label: 'Menunggu Dokumen Final', tone: 'warning' };
    case 'pending_archive_verification':
      return { label: 'Menunggu Verifikasi Arsip', tone: 'warning' };
    case 'needs_revision':
      return { label: 'Perlu Revisi', tone: 'warning' };
    case 'awaiting_item_return':
      return { label: 'Menunggu Pengembalian Barang', tone: 'warning' };
    case 'completed':
      return { label: 'Selesai (Arsip Digital)', tone: 'success' };
    case 'cancelled':
      return { label: 'Dibatalkan', tone: 'secondary' };
    case 'expired':
      return { label: 'Kedaluwarsa', tone: 'danger' };
  }
}

export function getExecutionStatusMeta(status: ExecutionStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'upcoming':
      return { label: 'Akan Datang', tone: 'info' };
    case 'ongoing':
      return { label: 'Berlangsung', tone: 'primary' };
    case 'finished':
      return { label: 'Waktu Acara Selesai', tone: 'secondary' };
  }
}

export interface LoanStepperStep {
  key: string;
  label: string;
  state: 'done' | 'active' | 'warning' | 'danger' | 'upcoming';
}

export function getRoomLoanStepperSteps(loan: RoomLoanItem): LoanStepperStep[] {
  const stepDefs = loan.has_items
    ? [
        { key: 'submitted', label: 'Pengajuan Tersimpan' },
        { key: 'final_doc', label: 'Dokumen Manual & Upload Final' },
        { key: 'archive_verify', label: 'Verifikasi ke Admin' },
        { key: 'item_return', label: 'Pengembalian Barang' },
        { key: 'completed', label: 'Arsipkan & Selesai' },
      ]
    : [
        { key: 'submitted', label: 'Pengajuan Tersimpan' },
        { key: 'final_doc', label: 'Dokumen Manual & Upload Final' },
        { key: 'archive_verify', label: 'Verifikasi ke Admin' },
        { key: 'completed', label: 'Arsipkan & Selesai' },
      ];

  const { status } = loan;

  if (status === 'cancelled' || status === 'expired') {
    const reachedIndex = loan.archived_at
      ? 3
      : loan.final_document_submitted_at
        ? 2
        : 1;

    return stepDefs.map((step, index) => ({
      ...step,
      state:
        index < reachedIndex
          ? 'done'
          : index === reachedIndex
            ? 'danger'
            : 'upcoming',
    }));
  }

  let activeIndex = 1;
  let isWarning = false;

  switch (status) {
    case 'awaiting_final_document':
      activeIndex = 1;
      break;
    case 'needs_revision':
      activeIndex = 1;
      isWarning = true;
      break;
    case 'pending_archive_verification':
      activeIndex = 2;
      break;
    case 'awaiting_item_return':
      activeIndex = 3;
      break;
    case 'completed':
      activeIndex = stepDefs.length - 1;
      break;
  }

  return stepDefs.map((step, index) => {
    if (status === 'completed') {
      return { ...step, state: 'done' };
    }
    if (index < activeIndex) {
      return { ...step, state: 'done' };
    }
    if (index === activeIndex) {
      return {
        ...step,
        state: isWarning ? 'warning' : 'active',
      };
    }
    return { ...step, state: 'upcoming' };
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateUploadFile(
  file: File | null | undefined,
  required = true,
): string | null {
  if (!file) {
    return required ? 'File wajib diunggah.' : null;
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return 'Format file harus PDF (.pdf).';
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
    return 'Tipe file harus PDF (application/pdf).';
  }

  if (file.size < MIN_UPLOAD_SIZE_BYTES) {
    return 'Ukuran file minimal 150 KB.';
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return 'Ukuran file maksimal 1 MB.';
  }

  return null;
}
