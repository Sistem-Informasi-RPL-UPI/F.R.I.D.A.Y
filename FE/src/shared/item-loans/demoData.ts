import type { BadgeTone } from '../ui';

export type BorrowerType = 'pj_mahasiswa' | 'organisasi_mahasiswa';
export type LoanPurposeCategory = 'kuliah' | 'kegiatan';
import { isValidInventoryCode } from '../lib/validation';

export type LoanItemId =
  'hdmi' | 'proyektor' | 'terminal_listrik' | 'kamera' | 'tripod' | 'speaker';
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
  condition: 'Baik';
  maxPerLoan: Record<BorrowerType, number>;
  iconClass: string;
}

export interface ItemLoanRecord {
  id: string;
  referenceNo: string;
  borrowerType: BorrowerType;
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

export interface LoanFormValues {
  borrowerType: BorrowerType;
  itemId: LoanItemId;
  quantity: string;
  borrowerName: string;
  borrowerNim: string;
  contactPhone: string;
  prodi: string;
  kelas: string;
  mataKuliah: string;
  dosenPengampu: string;
  ruangan: string;
  namaOrganisasi: string;
  namaKegiatan: string;
  lokasiKegiatan: string;
  nomorSurat: string;
  tanggalPinjam: string;
  jamMulai: string;
  tanggalKembali: string;
  jamSelesai: string;
  notes: string;
}

export interface VerifiedBorrowerUser {
  name: string;
  nim: string;
  verifiedRole: BorrowerType;
  verificationLabel: string;
  prodi?: string;
  organizationName?: string;
}

export const DEMO_VERIFIED_USERS: Record<BorrowerType, VerifiedBorrowerUser> = {
  pj_mahasiswa: {
    name: 'Alya Rahmadani',
    nim: '2201024',
    verifiedRole: 'pj_mahasiswa',
    verificationLabel: 'Terverifikasi: PJ Mahasiswa',
    prodi: 'RPL',
  },
  organisasi_mahasiswa: {
    name: 'Naufal Pratama',
    nim: '2201089',
    verifiedRole: 'organisasi_mahasiswa',
    verificationLabel: 'Terverifikasi: Organisasi Mahasiswa',
    organizationName: 'HIMARPL',
  },
};

export type LoanFormErrors = Partial<Record<keyof LoanFormValues, string>>;

export const PRODI_OPTIONS = [
  'RPL',
  'PGSD',
  'PGPAUD',
  'PMM',
  'TEKKOM',
] as const;

export const STORAGE_KEY = 'friday_peminjaman_barang_v1';
export const ITEM_STOCK_CHANGED_EVENT = 'friday:item-stock-changed';

export function notifyItemStockChanged(): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new CustomEvent(ITEM_STOCK_CHANGED_EVENT));
}

export const INITIAL_LOAN_ITEMS: readonly LoanItem[] = [
  {
    id: 'hdmi',
    code: 'INV-HDMI-01',
    name: 'Kabel HDMI',
    subtitle: 'Kabel HDMI 4K (5 Meter)',
    description:
      'Kabel transmisi audio-visual 5 meter untuk menghubungkan laptop ke proyektor atau layar kelas.',
    location: 'Ruang Logistik & Lab RPL',
    purposeCategory: 'kuliah',
    categoryLabel: 'Aksesoris',
    mediaTone: 'sky',
    illustration: 'cable',
    totalStock: 8,
    availableStock: 6,
    condition: 'Baik',
    maxPerLoan: {
      pj_mahasiswa: 1,
      organisasi_mahasiswa: 3,
    },
    iconClass: 'bi bi-plug',
  },
  {
    id: 'proyektor',
    code: 'AV-PRJ-014',
    name: 'Proyektor Epson EB-X06',
    subtitle: '3.600 lumens · HDMI · Kabel daya',
    description:
      'Proyektor LCD portable lengkap dengan kabel daya, remote, dan tas penyimpanan.',
    location: 'Ruang Logistik & Lab RPL',
    purposeCategory: 'kuliah',
    categoryLabel: 'Audio Visual',
    mediaTone: 'violet',
    illustration: 'projector',
    totalStock: 5,
    availableStock: 3,
    condition: 'Baik',
    maxPerLoan: {
      pj_mahasiswa: 1,
      organisasi_mahasiswa: 2,
    },
    iconClass: 'bi bi-projector',
  },
  {
    id: 'terminal_listrik',
    code: 'AV-TRM-012',
    name: 'Terminal Listrik',
    subtitle: 'Stop kontak 4 lubang · Kabel 5 meter',
    description:
      'Terminal listrik 4 lubang dengan saklar pengaman dan kabel 5 meter untuk kebutuhan kelas.',
    location: 'Ruang Logistik & Lab RPL',
    purposeCategory: 'kuliah',
    categoryLabel: 'Kelistrikan',
    mediaTone: 'sand',
    illustration: 'power_strip',
    totalStock: 6,
    availableStock: 5,
    condition: 'Baik',
    maxPerLoan: {
      pj_mahasiswa: 1,
      organisasi_mahasiswa: 2,
    },
    iconClass: 'bi bi-plug-fill',
  },
  {
    id: 'kamera',
    code: 'AV-CAM-008',
    name: 'Kamera Canon EOS M50',
    subtitle: 'Mirrorless 24.1MP · Lensa 15–45 mm',
    description:
      'Kamera mirrorless dengan lensa kit untuk dokumentasi kegiatan kelas dan organisasi.',
    location: 'Ruang Logistik & Lab RPL',
    purposeCategory: 'kuliah',
    categoryLabel: 'Dokumentasi',
    mediaTone: 'sky',
    illustration: 'camera',
    totalStock: 3,
    availableStock: 2,
    condition: 'Baik',
    maxPerLoan: {
      pj_mahasiswa: 2,
      organisasi_mahasiswa: 1,
    },
    iconClass: 'bi bi-camera',
  },
  {
    id: 'tripod',
    code: 'AV-TRI-021',
    name: 'Tripod Aluminium 1,7 m',
    subtitle: 'Kepala 3-way · Beban maks. 4 kg',
    description:
      'Tripod aluminium ringan dengan kepala three-way untuk kamera dan perekaman kegiatan.',
    location: 'Ruang Logistik & Lab RPL',
    purposeCategory: 'kuliah',
    categoryLabel: 'Aksesoris',
    mediaTone: 'sand',
    illustration: 'tripod',
    totalStock: 6,
    availableStock: 4,
    condition: 'Baik',
    maxPerLoan: {
      pj_mahasiswa: 2,
      organisasi_mahasiswa: 2,
    },
    iconClass: 'bi bi-camera-reels',
  },
  {
    id: 'speaker',
    code: 'INV-SPK-01',
    name: 'Speaker',
    subtitle: 'Speaker Portable Bluetooth + 2 Mic',
    description:
      'Speaker aktif portable dengan dua mikrofon nirkabel untuk presentasi kelas dan acara kampus.',
    location: 'Ruang Logistik & Lab RPL',
    purposeCategory: 'kegiatan',
    categoryLabel: 'Audio Visual',
    mediaTone: 'violet',
    illustration: 'speaker',
    totalStock: 4,
    availableStock: 2,
    condition: 'Baik',
    maxPerLoan: {
      pj_mahasiswa: 1,
      organisasi_mahasiswa: 2,
    },
    iconClass: 'bi bi-speaker',
  },
];

/** Barang yang tampil pada keranjang peminjaman PJ Mahasiswa. */
export const PJ_BASKET_ITEM_IDS: readonly LoanItemId[] = [
  'proyektor',
  'hdmi',
  'terminal_listrik',
];

/** Tanggal awal keranjang mengikuti contoh alur peminjaman. */
export const DEFAULT_BASKET_TANGGAL_PINJAM = '2026-12-02';
export const DEFAULT_BASKET_TANGGAL_KEMBALI = DEFAULT_BASKET_TANGGAL_PINJAM;

export const INITIAL_LOAN_RECORDS: readonly ItemLoanRecord[] = [
  {
    id: 'loan-seed-1',
    referenceNo: 'RPL/PJM/2025/0101',
    borrowerType: 'pj_mahasiswa',
    purposeCategory: 'kuliah',
    itemId: 'proyektor',
    itemCode: 'AV-PRJ-014',
    itemName: 'Proyektor Epson EB-X06',
    quantity: 1,
    borrowerName: 'Alya Rahmadani',
    borrowerNim: '2201024',
    contactPhone: '',
    prodi: 'RPL',
    kelas: '4A',
    ruangan: 'Lab Multimedia (R.12)',
    tanggalPinjam: '2025-06-19',
    jamMulai: '08:00',
    tanggalKembali: '2025-06-19',
    jamSelesai: '10:30',
    notes: 'Presentasi proyek kelompok.',
    status: 'disetujui',
    createdAt: '2025-06-18T08:30:00.000Z',
  },
  {
    id: 'loan-seed-2',
    referenceNo: 'RPL/PJM/2025/0102',
    borrowerType: 'organisasi_mahasiswa',
    purposeCategory: 'kegiatan',
    itemId: 'speaker',
    itemCode: 'INV-SPK-01',
    itemName: 'Speaker',
    quantity: 1,
    borrowerName: 'Naufal Pratama',
    borrowerNim: '2201089',
    contactPhone: '081398765432',
    namaOrganisasi: 'HIMARPL',
    namaKegiatan: 'Workshop UI/UX & Design System',
    lokasiKegiatan: 'Aula Kampus Cibiru',
    nomorSurat: '024/SU/HIMARPL/VI/2025',
    dokumenSuratName: 'surat-peminjaman-himarpl-024.pdf',
    tanggalPinjam: '2025-06-21',
    jamMulai: '08:30',
    tanggalKembali: '2025-06-21',
    jamSelesai: '16:00',
    notes: 'Butuh dua mikrofon nirkabel terisi penuh.',
    status: 'menunggu',
    createdAt: '2025-06-18T10:15:00.000Z',
  },
  {
    id: 'loan-seed-3',
    referenceNo: 'RPL/PJM/2026/0201',
    borrowerType: 'pj_mahasiswa',
    purposeCategory: 'kuliah',
    itemId: 'proyektor',
    itemCode: 'AV-PRJ-014',
    itemName: 'Proyektor Epson EB-X06',
    quantity: 2,
    borrowerName: 'Rafi Akbar',
    borrowerNim: '2201051',
    contactPhone: '',
    prodi: 'RPL',
    kelas: '3A',
    ruangan: 'R.203',
    tanggalPinjam: '2026-12-02',
    jamMulai: '08:00',
    tanggalKembali: '2026-12-02',
    jamSelesai: '10:30',
    notes: 'Kuliah Pemrograman Berorientasi Objek.',
    status: 'disetujui',
    createdAt: '2026-11-29T08:00:00.000Z',
  },
  {
    id: 'loan-seed-4',
    referenceNo: 'RPL/PJM/2026/0202',
    borrowerType: 'pj_mahasiswa',
    purposeCategory: 'kuliah',
    itemId: 'hdmi',
    itemCode: 'INV-HDMI-01',
    itemName: 'Kabel HDMI',
    quantity: 2,
    borrowerName: 'Siti Nurhaliza',
    borrowerNim: '2201077',
    contactPhone: '',
    prodi: 'RPL',
    kelas: '2B',
    ruangan: 'R.205',
    tanggalPinjam: '2026-12-02',
    jamMulai: '13:00',
    tanggalKembali: '2026-12-02',
    jamSelesai: '15:30',
    notes: 'Presentasi kelompok Basis Data.',
    status: 'disetujui',
    createdAt: '2026-11-29T08:15:00.000Z',
  },
  {
    id: 'loan-seed-5',
    referenceNo: 'RPL/PJM/2026/0203',
    borrowerType: 'pj_mahasiswa',
    purposeCategory: 'kuliah',
    itemId: 'terminal_listrik',
    itemCode: 'AV-TRM-012',
    itemName: 'Terminal Listrik',
    quantity: 1,
    borrowerName: 'Dimas Wijaya',
    borrowerNim: '2201042',
    contactPhone: '',
    prodi: 'RPL',
    kelas: '4B',
    ruangan: 'Lab RPL 2',
    tanggalPinjam: '2026-12-02',
    jamMulai: '09:30',
    tanggalKembali: '2026-12-02',
    jamSelesai: '12:00',
    notes: 'Praktikum Jaringan Komputer.',
    status: 'disetujui',
    createdAt: '2026-11-29T09:00:00.000Z',
  },
  {
    id: 'loan-seed-6',
    referenceNo: 'RPL/PJM/2026/0204',
    borrowerType: 'pj_mahasiswa',
    purposeCategory: 'kuliah',
    itemId: 'proyektor',
    itemCode: 'AV-PRJ-014',
    itemName: 'Proyektor Epson EB-X06',
    quantity: 5,
    borrowerName: 'Panitia UAS RPL',
    borrowerNim: '2201010',
    contactPhone: '',
    prodi: 'RPL',
    kelas: 'Gabungan',
    ruangan: 'Gedung Utama',
    tanggalPinjam: '2026-12-03',
    jamMulai: '07:30',
    tanggalKembali: '2026-12-03',
    jamSelesai: '16:30',
    notes: 'Sidang & ujian serentak.',
    status: 'disetujui',
    createdAt: '2026-11-29T10:00:00.000Z',
  },
];

export function getAvailableStockForDate(
  item: LoanItem,
  records: readonly ItemLoanRecord[],
  targetDate: string,
): number {
  if (!targetDate) {
    return item.availableStock;
  }

  const bookedOnDate = records.reduce((sum, record) => {
    const isActiveBooking =
      record.status === 'menunggu' || record.status === 'disetujui';
    if (
      record.itemId === item.id &&
      isActiveBooking &&
      targetDate >= record.tanggalPinjam &&
      targetDate <= record.tanggalKembali
    ) {
      return sum + record.quantity;
    }

    return sum;
  }, 0);

  return Math.max(0, item.totalStock - bookedOnDate);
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

export function getBorrowerLabel(borrowerType: BorrowerType): string {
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

export function createDefaultFormValues(
  borrowerType: BorrowerType,
  itemId: LoanItemId = 'hdmi',
): LoanFormValues {
  const user = DEMO_VERIFIED_USERS[borrowerType];

  return {
    borrowerType,
    itemId,
    quantity: '1',
    borrowerName: user.name,
    borrowerNim: user.nim,
    contactPhone: '',
    prodi: user.prodi ?? 'RPL',
    kelas: '',
    mataKuliah: '',
    dosenPengampu: '',
    ruangan: '',
    namaOrganisasi: user.organizationName ?? '',
    namaKegiatan: '',
    lokasiKegiatan: '',
    nomorSurat: '',
    tanggalPinjam: '2025-06-20',
    jamMulai: '08:00',
    tanggalKembali: '2025-06-20',
    jamSelesai: '10:30',
    notes: '',
  };
}

export function validateLoanForm(
  values: LoanFormValues,
  item: LoanItem | undefined,
): LoanFormErrors {
  const errors: LoanFormErrors = {};

  if (!item) {
    errors.itemId = 'Pilih barang yang tersedia terlebih dahulu.';
  } else if (
    values.borrowerType === 'pj_mahasiswa' &&
    item.purposeCategory !== 'kuliah'
  ) {
    errors.itemId =
      'Barang ini hanya dapat dipinjam oleh Organisasi Mahasiswa untuk kebutuhan kegiatan.';
  } else if (item.availableStock <= 0) {
    errors.itemId = `Stok ${item.name} sedang habis.`;
  }

  const parsedQty = Number(values.quantity);
  if (
    !values.quantity.trim() ||
    !Number.isInteger(parsedQty) ||
    parsedQty < 1
  ) {
    errors.quantity = 'Jumlah unit minimal 1.';
  } else if (item) {
    const maxForRole = item.maxPerLoan[values.borrowerType];
    if (parsedQty > maxForRole) {
      errors.quantity = `Maksimal ${maxForRole} unit untuk ${getBorrowerLabel(values.borrowerType)}.`;
    } else if (parsedQty > item.availableStock) {
      errors.quantity = `Stok tersedia hanya ${item.availableStock} unit.`;
    }
  }

  if (!values.borrowerName.trim()) {
    errors.borrowerName = 'Nama peminjam wajib diisi.';
  }

  if (!values.borrowerNim.trim()) {
    errors.borrowerNim = 'NIM wajib diisi.';
  }

  if (!values.tanggalPinjam) {
    errors.tanggalPinjam = 'Tanggal pinjam wajib diisi.';
  }

  if (!values.jamMulai) {
    errors.jamMulai = 'Jam mulai wajib diisi.';
  }

  if (!values.jamSelesai) {
    errors.jamSelesai = 'Jam selesai wajib diisi.';
  }

  if (values.borrowerType === 'pj_mahasiswa') {
    if (!values.prodi.trim()) {
      errors.prodi = 'Program studi wajib dipilih.';
    }
    if (!values.kelas.trim()) {
      errors.kelas = 'Kelas wajib diisi.';
    }
    if (!values.ruangan.trim()) {
      errors.ruangan = 'Ruangan kuliah wajib diisi.';
    }

    if (
      values.jamMulai &&
      values.jamSelesai &&
      values.jamSelesai <= values.jamMulai
    ) {
      errors.jamSelesai = 'Jam selesai harus lebih akhir dari jam mulai.';
    }
  } else {
    if (!values.contactPhone.trim()) {
      errors.contactPhone = 'Nomor HP / WhatsApp wajib diisi.';
    }
    if (!values.namaOrganisasi.trim()) {
      errors.namaOrganisasi = 'Nama organisasi wajib diisi.';
    }
    if (!values.namaKegiatan.trim()) {
      errors.namaKegiatan = 'Nama kegiatan wajib diisi.';
    }
    if (!values.lokasiKegiatan.trim()) {
      errors.lokasiKegiatan = 'Lokasi kegiatan wajib diisi.';
    }
    if (!values.nomorSurat.trim()) {
      errors.nomorSurat = 'Nomor surat / proposal kegiatan wajib diisi.';
    }
    if (!values.tanggalKembali) {
      errors.tanggalKembali = 'Tanggal pengembalian wajib diisi.';
    }

    if (
      values.tanggalPinjam &&
      values.jamMulai &&
      values.tanggalKembali &&
      values.jamSelesai
    ) {
      const startIso = `${values.tanggalPinjam}T${values.jamMulai}`;
      const endIso = `${values.tanggalKembali}T${values.jamSelesai}`;
      if (endIso <= startIso) {
        errors.jamSelesai =
          'Waktu pengembalian harus lebih akhir dari waktu mulai pinjam.';
      }
    }
  }

  return errors;
}

export function generateReferenceNo(existingCount: number): string {
  const sequence = String(101 + existingCount).padStart(4, '0');
  return `RPL/PJM/2025/${sequence}`;
}

export interface PersistedLoanState {
  items: LoanItem[];
  records: ItemLoanRecord[];
}

function cloneInitialState(): PersistedLoanState {
  return {
    items: INITIAL_LOAN_ITEMS.map((item) => ({
      ...item,
      maxPerLoan: { ...item.maxPerLoan },
    })),
    records: INITIAL_LOAN_RECORDS.map((record) => ({ ...record })),
  };
}

export function loadLoanState(): PersistedLoanState {
  if (typeof window === 'undefined') {
    return cloneInitialState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return cloneInitialState();
    }

    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('items' in parsed) ||
      !('records' in parsed) ||
      !Array.isArray(parsed.items) ||
      !Array.isArray(parsed.records)
    ) {
      return cloneInitialState();
    }

    const persistedItems = parsed.items as LoanItem[];
    const hydratedItems: LoanItem[] = persistedItems.map((stored) => {
      const canonical = INITIAL_LOAN_ITEMS.find(
        (item) => item.id === stored.id,
      );
      const merged: LoanItem = canonical
        ? { ...canonical, ...stored, maxPerLoan: { ...stored.maxPerLoan } }
        : { ...stored, maxPerLoan: { ...stored.maxPerLoan } };

      return {
        ...merged,
        totalStock: Math.max(0, merged.totalStock),
        availableStock: Math.min(
          Math.max(0, merged.totalStock),
          Math.max(0, merged.availableStock),
        ),
      };
    });

    return {
      items: hydratedItems,
      records: parsed.records as ItemLoanRecord[],
    };
  } catch {
    return cloneInitialState();
  }
}

export function saveLoanState(
  items: readonly LoanItem[],
  records: readonly ItemLoanRecord[],
): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ items, records }),
    );
    notifyItemStockChanged();
  } catch {
    // Abaikan kegagalan storage (mis. quota penuh atau mode privat)
  }
}

/* ---------------------------------------------------------------------------
   Admin item catalog (CRUD)
   --------------------------------------------------------------------------- */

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
  maxPerLoanOrg?: string;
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
    maxPerLoan: { ...formData.maxPerLoan },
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
    maxPerLoan: { ...formData.maxPerLoan },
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

  const orgLimit = formData.maxPerLoan.organisasi_mahasiswa;
  if (!Number.isInteger(orgLimit) || orgLimit < 1) {
    errors.maxPerLoanOrg = 'Batas pinjam Organisasi minimal 1 unit.';
  } else if (stockValid && orgLimit > parsedStock) {
    errors.maxPerLoanOrg =
      'Batas pinjam Organisasi tidak boleh melebihi stok total.';
  }

  return errors;
}
