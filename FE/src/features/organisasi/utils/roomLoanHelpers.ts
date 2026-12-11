import type { BadgeTone } from '../../../shared/ui';
import type { RoomLoanItem, RoomLoanStatus } from '../api/organisasiApi';

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export function getRoomLoanStatusMeta(status: RoomLoanStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'pending_verification':
      return { label: 'Menunggu Verifikasi', tone: 'accent' };
    case 'needs_revision':
      return { label: 'Perlu Revisi', tone: 'accent' };
    case 'awaiting_sik':
      return { label: 'Menunggu SIK', tone: 'secondary' };
    case 'verifying_sik':
      return { label: 'Verifikasi SIK', tone: 'primary' };
    case 'approved':
      return { label: 'Disetujui', tone: 'success' };
    case 'completed':
      return { label: 'Selesai', tone: 'secondary' };
    case 'rejected':
      return { label: 'Ditolak', tone: 'danger' };
    case 'cancelled':
      return { label: 'Dibatalkan', tone: 'secondary' };
    case 'expired':
      return { label: 'Kedaluwarsa', tone: 'danger' };
  }
}

export interface LoanStepperStep {
  key: string;
  label: string;
  state: 'done' | 'active' | 'warning' | 'danger' | 'upcoming';
}

export function getRoomLoanStepperSteps(loan: RoomLoanItem): LoanStepperStep[] {
  const stepDefs = [
    { key: 'initial', label: 'Verifikasi SPM' },
    { key: 'awaiting_sik', label: 'Urus & Upload SIK' },
    { key: 'verifying_sik', label: 'Verifikasi SIK' },
    { key: 'approved', label: 'Disetujui' },
    { key: 'completed', label: 'Selesai' },
  ];

  const { status, revision_stage: revStage } = loan;

  if (status === 'rejected' || status === 'cancelled' || status === 'expired') {
    const reachedIndex = loan.sik_verified_at
      ? 3
      : loan.sik_submitted_at
        ? 2
        : loan.verified_at
          ? 1
          : 0;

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

  let activeIndex = 0;
  let isRevisionWarning = false;

  switch (status) {
    case 'pending_verification':
      activeIndex = 0;
      break;
    case 'needs_revision':
      activeIndex = revStage === 'sik' ? 2 : 0;
      isRevisionWarning = true;
      break;
    case 'awaiting_sik':
      activeIndex = 1;
      break;
    case 'verifying_sik':
      activeIndex = 2;
      break;
    case 'approved':
      activeIndex = 3;
      break;
    case 'completed':
      activeIndex = 4;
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
        state: isRevisionWarning
          ? 'warning'
          : status === 'approved'
            ? 'done'
            : 'active',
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

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return 'Ukuran file maksimal 10 MB.';
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return 'Format file harus PDF, JPG, JPEG, atau PNG.';
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
    return 'Tipe MIME file harus PDF, JPG, atau PNG.';
  }

  return null;
}
