import type { BadgeTone } from '../ui';

export type BorrowerType = 'pj_mahasiswa' | 'organisasi_mahasiswa';
export type LoanPurposeCategory = 'kuliah' | 'kegiatan';
import { isValidInventoryCode } from '../lib/validation';

export type LoanItemId =
  | `${number}`
  | 'hdmi'
  | 'proyektor'
  | 'terminal_listrik'
  | 'kamera'
  | 'tripod'
  | 'speaker';
export type ItemLoanStatus =
  'menunggu' | 'disetujui' | 'ditolak' | 'dikembalikan' | 'dibatalkan';

export type LoanItemMediaTone = 'violet' | 'sky' | 'sand';
export type LoanItemIllustration =
  'projector' | 'camera' | 'tripod' | 'cable' | 'power_strip' | 'speaker';

export interface LoanItem {
  id: LoanItemId;
  code: string;
  name: string;
  subtitle: string;
  description: string;
  location: string;
  purposeCategory: LoanPurposeCategory;
  categoryLabel: string;
  mediaTone: LoanItemMediaTone;
  illustration: LoanItemIllustration;
  totalStock: number;
  availableStock: number;
  condition: string;
  maxPerLoan: Record<BorrowerType, number>;
  iconClass: string;
}

export interface ItemLoanRecord {
  id: string;
  referenceNo: string;
  roomLoanId?: number;
  roomLoanStatus?: string;
  statusLabel?: string;
  borrowerType: BorrowerType | 'direct';
  purposeCategory: LoanPurposeCategory;
  itemId: LoanItemId;
  itemCode: string;
  itemName: string;
  quantity: number;
  borrowerName: string;
  borrowerNim: string;
  contactPhone: string;
  prodi?: string;
  kelas?: string;
  mataKuliah?: string;
  dosenPengampu?: string;
  ruangan?: string;
  namaOrganisasi?: string;
  namaKegiatan?: string;
  lokasiKegiatan?: string;
  nomorSurat?: string;
  dokumenSuratName?: string;
  tanggalPinjam: string;
  jamMulai: string;
  tanggalKembali: string;
  jamSelesai: string;
  notes: string;
  status: ItemLoanStatus;
  createdAt: string;
}

export const ITEM_STOCK_CHANGED_EVENT = 'friday:item-stock-changed';

export function notifyItemStockChanged(): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new CustomEvent(ITEM_STOCK_CHANGED_EVENT));
}

export function getPurposeCategory(
  borrowerType: BorrowerType,
): LoanPurposeCategory {
  return borrowerType === 'pj_mahasiswa' ? 'kuliah' : 'kegiatan';
}

export function getBorrowerTypeForPurpose(
  category: LoanPurposeCategory,
): BorrowerType {
  return category === 'kuliah' ? 'pj_mahasiswa' : 'organisasi_mahasiswa';
}

export function getVisibleItemsForRole(
  items: readonly LoanItem[],
  role: BorrowerType,
): LoanItem[] {
  if (role === 'pj_mahasiswa') {
    return items.filter((item) => item.purposeCategory === 'kuliah');
  }
  return [...items];
}

export function getBorrowerLabel(
  borrowerType: ItemLoanRecord['borrowerType'],
): string {
  if (borrowerType === 'direct') return 'Peminjaman langsung';
  return borrowerType === 'pj_mahasiswa'
    ? 'PJ Mahasiswa'
    : 'Organisasi Mahasiswa';
}

export function getPurposeLabel(category: LoanPurposeCategory): string {
  return category === 'kuliah' ? 'Kebutuhan Kuliah' : 'Kebutuhan Kegiatan';
}

export function getStatusMeta(status: ItemLoanStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'menunggu':
      return { label: 'Menunggu Persetujuan', tone: 'accent' };
    case 'disetujui':
      return { label: 'Disetujui', tone: 'success' };
    case 'ditolak':
      return { label: 'Ditolak', tone: 'danger' };
    case 'dikembalikan':
      return { label: 'Dikembalikan', tone: 'secondary' };
    case 'dibatalkan':
      return { label: 'Dibatalkan', tone: 'danger' };
  }
}

export type AdminItemFormData = Omit<LoanItem, 'id' | 'totalStock'> & {
  totalStock: number | string;
};

export interface AdminItemFormErrors {
  name?: string;
  code?: string;
  totalStock?: string;
  subtitle?: string;
  description?: string;
  location?: string;
}

export function createNewLoanItem(
  formData: AdminItemFormData,
  existingCodes: readonly string[],
): LoanItem | null {
  const trimmedName = formData.name.trim();
  const trimmedCode = formData.code.trim();
  const trimmedSubtitle = formData.subtitle.trim();
  const parsedStock = Number(formData.totalStock);

  if (!trimmedName) return null;
  if (!trimmedCode) return null;
  if (existingCodes.includes(trimmedCode)) return null;
  if (!Number.isInteger(parsedStock) || parsedStock <= 0) return null;

  const newId = `${trimmedName
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')}-${Date.now()}` as LoanItemId;

  return {
    ...formData,
    id: newId,
    name: trimmedName,
    code: trimmedCode,
    subtitle: trimmedSubtitle,
    totalStock: parsedStock,
    availableStock: parsedStock,
    maxPerLoan: {
      ...formData.maxPerLoan,
      organisasi_mahasiswa: Math.max(1, parsedStock),
    },
  };
}

export function updateExistingLoanItem(
  item: LoanItem,
  formData: AdminItemFormData,
): LoanItem {
  const parsedStock = Number(formData.totalStock);
  const delta = parsedStock - item.totalStock;

  return {
    ...item,
    ...formData,
    name: formData.name.trim(),
    code: formData.code.trim(),
    subtitle: formData.subtitle.trim(),
    totalStock: parsedStock,
    // availableStock grows/shrinks with totalStock
    availableStock: Math.max(0, item.availableStock + delta),
    maxPerLoan: {
      ...formData.maxPerLoan,
      organisasi_mahasiswa: Math.max(1, parsedStock),
    },
  };
}

export function validateAdminItemForm(
  formData: AdminItemFormData,
  existingCodes: readonly string[],
  currentItemCode?: string,
): AdminItemFormErrors {
  const errors: AdminItemFormErrors = {};
  const trimmedName = formData.name.trim();
  const trimmedCode = formData.code.trim();
  const trimmedSubtitle = formData.subtitle.trim();
  const trimmedDescription = formData.description.trim();
  const trimmedLocation = formData.location.trim();

  if (!trimmedName) {
    errors.name = 'Nama barang wajib diisi.';
  } else if (trimmedName.length < 3) {
    errors.name = 'Nama barang minimal 3 karakter.';
  } else if (trimmedName.length > 100) {
    errors.name = 'Nama barang maksimal 100 karakter.';
  }

  if (!trimmedCode) {
    errors.code = 'Kode inventaris wajib diisi.';
  } else if (!isValidInventoryCode(trimmedCode)) {
    errors.code =
      'Kode inventaris harus 2–30 karakter (huruf, angka, -, _, atau /).';
  } else if (
    existingCodes.some(
      (code) => code.trim().toLowerCase() === trimmedCode.toLowerCase(),
    ) &&
    trimmedCode.toLowerCase() !== (currentItemCode ?? '').trim().toLowerCase()
  ) {
    errors.code = 'Kode inventaris sudah digunakan. Gunakan kode lain.';
  }

  if (trimmedSubtitle.length > 120) {
    errors.subtitle = 'Subjudul / spesifikasi maksimal 120 karakter.';
  }

  if (trimmedDescription.length > 500) {
    errors.description = 'Deskripsi maksimal 500 karakter.';
  }

  if (!trimmedLocation) {
    errors.location = 'Lokasi penyimpanan wajib diisi.';
  } else if (trimmedLocation.length < 3) {
    errors.location = 'Lokasi penyimpanan minimal 3 karakter.';
  } else if (trimmedLocation.length > 120) {
    errors.location = 'Lokasi penyimpanan maksimal 120 karakter.';
  }

  const parsedStock = Number(formData.totalStock);
  const stockValid =
    Boolean(formData.totalStock.toString().trim()) &&
    Number.isInteger(parsedStock) &&
    parsedStock > 0;
  if (!stockValid) {
    errors.totalStock = 'Stok total harus angka bulat positif.';
  } else if (parsedStock > 9999) {
    errors.totalStock = 'Stok total maksimal 9999 unit.';
  }

  return errors;
}
