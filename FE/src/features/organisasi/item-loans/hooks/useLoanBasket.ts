import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  hasLetters,
  isValidIndonesianPhone,
  isValidNim,
  isValidTimeHHMM,
  NIM_ERROR_MESSAGE,
  PHONE_ERROR_MESSAGE,
} from '@/shared/lib/validation';
import {
  DEMO_VERIFIED_USERS,
  generateReferenceNo,
  getAvailableStockForDate,
  getPurposeCategory,
  loadLoanState,
  PJ_BASKET_ITEM_IDS,
  saveLoanState,
  type BorrowerType,
  type ItemLoanRecord,
  type LoanItem,
  type LoanItemId,
} from '@/shared/item-loans/demoData';

export const MAX_BASKET_NOTES_LENGTH = 500;
export const MAX_LOAN_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface BasketEntry {
  itemId: LoanItemId;
  quantity: number;
}

export interface BasketLine {
  item: LoanItem;
  quantity: number;
  availableOnDate: number;
  maxQuantity: number;
}

export interface BasketDetailValues {
  kelas: string;
  ruangan: string;
  penanggungJawab: string;
  nimPenanggungJawab: string;
  contactPhone: string;
  namaKegiatan: string;
  lokasiKegiatan: string;
  nomorSurat: string;
  dokumenSurat: File | null;
  tanggalPinjam: string;
  tanggalKembali: string;
  jamMulai: string;
  jamSelesai: string;
  notes: string;
}

export type BasketDetailErrors = Partial<
  Record<keyof BasketDetailValues, string>
>;

export interface BasketSubmissionSuccess {
  message: string;
  items: readonly { id: LoanItemId; name: string; quantity: number }[];
  jamMulai: string;
  jamSelesai: string;
  summaryMeta: string;
}

function createInitialDetailValues(
  verifiedRole: BorrowerType,
  todayDate: string,
): BasketDetailValues {
  return {
    kelas: '',
    ruangan: '',
    penanggungJawab: '',
    nimPenanggungJawab: '',
    contactPhone: '',
    namaKegiatan: '',
    lokasiKegiatan: '',
    nomorSurat: '',
    dokumenSurat: null,
    tanggalPinjam: verifiedRole === 'pj_mahasiswa' ? todayDate : '',
    tanggalKembali: verifiedRole === 'pj_mahasiswa' ? todayDate : '',
    jamMulai: '08:00',
    jamSelesai: '10:00',
    notes: '',
  };
}

function createDefaultEntries(
  items: readonly LoanItem[],
  verifiedRole: BorrowerType = 'pj_mahasiswa',
): BasketEntry[] {
  if (verifiedRole === 'organisasi_mahasiswa') {
    return items.map((item) => ({ itemId: item.id, quantity: 0 }));
  }

  return PJ_BASKET_ITEM_IDS.flatMap((itemId) => {
    const item = items.find((entry) => entry.id === itemId);
    if (!item) {
      return [];
    }

    return [{ itemId, quantity: 0 }];
  });
}

export function getMaxBasketQuantity(
  item: LoanItem,
  availableOnDate: number = item.availableStock,
  verifiedRole: BorrowerType = 'pj_mahasiswa',
): number {
  if (verifiedRole === 'organisasi_mahasiswa') {
    return Math.max(0, availableOnDate);
  }

  return availableOnDate > 0
    ? Math.min(availableOnDate, item.maxPerLoan.pj_mahasiswa)
    : 0;
}

export function useLoanBasket(verifiedRole: BorrowerType = 'pj_mahasiswa') {
  const activeUser = DEMO_VERIFIED_USERS[verifiedRole];
  const [initialState] = useState(() => loadLoanState());
  const [items, setItems] = useState<LoanItem[]>(initialState.items);
  const [records, setRecords] = useState<ItemLoanRecord[]>(
    initialState.records,
  );
  const [entries, setEntries] = useState<BasketEntry[]>(() =>
    createDefaultEntries(initialState.items, verifiedRole),
  );
  const [todayDate] = useState<string>(() => getTodayIsoDate());
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailValues, setDetailValues] = useState<BasketDetailValues>(() =>
    createInitialDetailValues(verifiedRole, todayDate),
  );
  const [errors, setErrors] = useState<BasketDetailErrors>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [submissionSuccess, setSubmissionSuccess] =
    useState<BasketSubmissionSuccess | null>(null);

  const tanggalPinjam = detailValues.tanggalPinjam;
  const tanggalKembali = detailValues.tanggalKembali;
  const activeStockDate = tanggalPinjam || todayDate;
  const isScheduleValid =
    verifiedRole === 'organisasi_mahasiswa' || Boolean(tanggalPinjam);

  const lines: BasketLine[] = entries.flatMap((entry) => {
    const item = items.find((candidate) => candidate.id === entry.itemId);
    if (!item) {
      return [];
    }

    const availableOnDate = getAvailableStockForDate(
      item,
      records,
      activeStockDate,
    );
    const maxQuantity = getMaxBasketQuantity(
      item,
      availableOnDate,
      verifiedRole,
    );

    return [
      {
        item,
        quantity: submissionSuccess
          ? entry.quantity
          : Math.min(entry.quantity, maxQuantity),
        availableOnDate,
        maxQuantity,
      },
    ];
  });
  const selectedLines = lines.filter((line) => line.quantity > 0);
  const totalUnits = selectedLines.reduce(
    (total, line) => total + line.quantity,
    0,
  );

  const dismissSubmissionSuccess = useCallback(() => {
    setSubmissionSuccess(null);
    setIsDetailOpen(false);
    setEntries((previous) =>
      previous.map((entry) => ({ ...entry, quantity: 0 })),
    );
    setDetailValues(createInitialDetailValues(verifiedRole, todayDate));
    setErrors({});
    setModalError(null);
  }, [verifiedRole, todayDate]);

  useEffect(() => {
    if (!submissionSuccess) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        dismissSubmissionSuccess();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [submissionSuccess, dismissSubmissionSuccess]);

  function updateQuantity(itemId: LoanItemId, nextQuantity: number) {
    setEntries((previous) =>
      previous.map((entry) => {
        if (entry.itemId !== itemId) {
          return entry;
        }

        const item = items.find((candidate) => candidate.id === itemId);
        if (!item) {
          return entry;
        }

        const availableOnDate = getAvailableStockForDate(
          item,
          records,
          activeStockDate,
        );
        const maxQuantity = getMaxBasketQuantity(
          item,
          availableOnDate,
          verifiedRole,
        );

        return {
          ...entry,
          quantity: Math.min(maxQuantity, Math.max(0, nextQuantity)),
        };
      }),
    );
    setSubmissionSuccess(null);
  }

  function removeItem(itemId: LoanItemId) {
    setEntries((previous) =>
      previous.filter((entry) => entry.itemId !== itemId),
    );
    setSubmissionSuccess(null);
  }

  function openDetail() {
    if (selectedLines.length === 0 || !isScheduleValid) {
      return;
    }

    setErrors({});
    setModalError(null);
    setIsDetailOpen(true);
  }

  function closeDetail() {
    setIsDetailOpen(false);
    setErrors({});
    setModalError(null);
  }

  function updateDetailField<K extends keyof BasketDetailValues>(
    field: K,
    value: BasketDetailValues[K],
  ) {
    if (field === 'dokumenSurat' && value instanceof File) {
      const isPdfFile =
        value.type === 'application/pdf' ||
        value.name.toLowerCase().endsWith('.pdf');
      if (!isPdfFile) {
        setErrors((previous) => ({
          ...previous,
          dokumenSurat: 'Dokumen surat peminjaman harus berformat PDF.',
        }));
        setModalError(null);
        return;
      }

      if (value.size > MAX_LOAN_DOCUMENT_SIZE_BYTES) {
        setErrors((previous) => ({
          ...previous,
          dokumenSurat: 'Ukuran dokumen maksimal 5 MB.',
        }));
        setModalError(null);
        return;
      }
    }

    const nextValue = (
      field === 'notes' && typeof value === 'string'
        ? value.slice(0, MAX_BASKET_NOTES_LENGTH)
        : value
    ) as BasketDetailValues[K];

    setDetailValues((previous) => {
      const updated = { ...previous, [field]: nextValue };
      if (
        field === 'tanggalPinjam' &&
        typeof nextValue === 'string' &&
        previous.tanggalKembali &&
        previous.tanggalKembali < nextValue
      ) {
        updated.tanggalKembali = '';
      }
      return updated;
    });
    setErrors((previous) => {
      if (!previous[field]) {
        return previous;
      }

      const next = { ...previous };
      delete next[field];
      return next;
    });
    setModalError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationErrors: BasketDetailErrors = {};

    if (selectedLines.length === 0) {
      setModalError('Pilih minimal 1 barang sebelum mengirim permintaan.');
      return;
    }

    if (!isScheduleValid) {
      setModalError('Pilih tanggal pinjam yang valid terlebih dahulu.');
      return;
    }

    const unavailableLine = selectedLines.find(
      (line) => line.quantity > line.availableOnDate,
    );
    if (unavailableLine) {
      setModalError(
        `Stok ${unavailableLine.item.name} tidak mencukupi pada tanggal yang dipilih.`,
      );
      return;
    }

    if (verifiedRole === 'pj_mahasiswa') {
      const kelas = detailValues.kelas.trim();
      if (!kelas) {
        validationErrors.kelas = 'Kelas wajib diisi.';
      } else if (kelas.length < 2) {
        validationErrors.kelas = 'Kelas minimal 2 karakter.';
      } else if (kelas.length > 60) {
        validationErrors.kelas = 'Kelas maksimal 60 karakter.';
      }

      const ruangan = detailValues.ruangan.trim();
      if (!ruangan) {
        validationErrors.ruangan = 'Ruangan kuliah wajib diisi.';
      } else if (ruangan.length < 2) {
        validationErrors.ruangan = 'Ruangan kuliah minimal 2 karakter.';
      } else if (ruangan.length > 60) {
        validationErrors.ruangan = 'Ruangan kuliah maksimal 60 karakter.';
      }
    } else {
      const pjName = detailValues.penanggungJawab.trim();
      if (!pjName) {
        validationErrors.penanggungJawab = 'Nama penanggung jawab wajib diisi.';
      } else if (pjName.length < 3) {
        validationErrors.penanggungJawab =
          'Nama penanggung jawab minimal 3 karakter.';
      } else if (pjName.length > 120) {
        validationErrors.penanggungJawab =
          'Nama penanggung jawab maksimal 120 karakter.';
      } else if (!hasLetters(pjName)) {
        validationErrors.penanggungJawab =
          'Nama penanggung jawab harus mengandung huruf.';
      }

      const nim = detailValues.nimPenanggungJawab.trim();
      if (!nim) {
        validationErrors.nimPenanggungJawab = 'NIM wajib diisi.';
      } else if (!isValidNim(nim)) {
        validationErrors.nimPenanggungJawab = NIM_ERROR_MESSAGE;
      }

      const phone = detailValues.contactPhone.trim();
      if (!phone) {
        validationErrors.contactPhone = 'Nomor HP / WhatsApp wajib diisi.';
      } else if (!isValidIndonesianPhone(phone)) {
        validationErrors.contactPhone = PHONE_ERROR_MESSAGE;
      }

      const namaKegiatan = detailValues.namaKegiatan.trim();
      if (!namaKegiatan) {
        validationErrors.namaKegiatan = 'Nama kegiatan wajib diisi.';
      } else if (namaKegiatan.length < 3) {
        validationErrors.namaKegiatan = 'Nama kegiatan minimal 3 karakter.';
      } else if (namaKegiatan.length > 180) {
        validationErrors.namaKegiatan = 'Nama kegiatan maksimal 180 karakter.';
      }

      const lokasiKegiatan = detailValues.lokasiKegiatan.trim();
      if (!lokasiKegiatan) {
        validationErrors.lokasiKegiatan = 'Lokasi kegiatan wajib diisi.';
      } else if (lokasiKegiatan.length < 3) {
        validationErrors.lokasiKegiatan = 'Lokasi kegiatan minimal 3 karakter.';
      } else if (lokasiKegiatan.length > 150) {
        validationErrors.lokasiKegiatan =
          'Lokasi kegiatan maksimal 150 karakter.';
      }

      const nomorSurat = detailValues.nomorSurat.trim();
      if (!nomorSurat) {
        validationErrors.nomorSurat =
          'Nomor surat / proposal kegiatan wajib diisi.';
      } else if (nomorSurat.length < 3) {
        validationErrors.nomorSurat =
          'Nomor surat / proposal minimal 3 karakter.';
      } else if (nomorSurat.length > 80) {
        validationErrors.nomorSurat =
          'Nomor surat / proposal maksimal 80 karakter.';
      }

      if (!detailValues.dokumenSurat) {
        validationErrors.dokumenSurat =
          'Dokumen surat peminjaman wajib diunggah.';
      }

      if (!detailValues.tanggalPinjam) {
        validationErrors.tanggalPinjam =
          'Tanggal mulai kegiatan wajib dipilih.';
      }

      if (!detailValues.tanggalKembali) {
        validationErrors.tanggalKembali = 'Tanggal pengembalian wajib dipilih.';
      }
    }

    if (!detailValues.jamMulai) {
      validationErrors.jamMulai = 'Jam mulai wajib diisi.';
    } else if (!isValidTimeHHMM(detailValues.jamMulai)) {
      validationErrors.jamMulai = 'Format jam mulai harus HH:MM.';
    }

    if (!detailValues.jamSelesai) {
      validationErrors.jamSelesai = 'Jam selesai wajib diisi.';
    } else if (!isValidTimeHHMM(detailValues.jamSelesai)) {
      validationErrors.jamSelesai = 'Format jam selesai harus HH:MM.';
    } else if (verifiedRole === 'pj_mahasiswa') {
      if (
        detailValues.jamMulai &&
        isValidTimeHHMM(detailValues.jamMulai) &&
        detailValues.jamSelesai <= detailValues.jamMulai
      ) {
        validationErrors.jamSelesai =
          'Jam selesai harus lebih akhir dari jam mulai.';
      }
    } else if (
      detailValues.tanggalPinjam &&
      detailValues.jamMulai &&
      isValidTimeHHMM(detailValues.jamMulai) &&
      detailValues.tanggalKembali &&
      detailValues.jamSelesai
    ) {
      const startIso = `${detailValues.tanggalPinjam}T${detailValues.jamMulai}`;
      const endIso = `${detailValues.tanggalKembali}T${detailValues.jamSelesai}`;
      if (endIso <= startIso) {
        validationErrors.jamSelesai =
          'Waktu pengembalian harus lebih akhir dari waktu mulai pinjam.';
      }
    }

    if (detailValues.notes.length > MAX_BASKET_NOTES_LENGTH) {
      validationErrors.notes = `Catatan maksimal ${MAX_BASKET_NOTES_LENGTH} karakter.`;
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setModalError('Lengkapi detail peminjaman sebelum mengirim permintaan.');
      return;
    }

    const purposeCategory = getPurposeCategory(verifiedRole);
    const trimmedKelas = detailValues.kelas.trim();
    const trimmedRuangan = detailValues.ruangan.trim();
    const trimmedPenanggungJawab = detailValues.penanggungJawab.trim();
    const trimmedNimPenanggungJawab = detailValues.nimPenanggungJawab.trim();
    const trimmedContactPhone = detailValues.contactPhone.trim();
    const trimmedNamaKegiatan = detailValues.namaKegiatan.trim();
    const trimmedLokasiKegiatan = detailValues.lokasiKegiatan.trim();
    const trimmedNomorSurat = detailValues.nomorSurat.trim();
    const organizationName = activeUser.organizationName ?? 'HIMARPL';

    const newRecords: ItemLoanRecord[] = selectedLines.map((line, index) => ({
      id: `loan-${Date.now()}-${records.length + index + 1}`,
      referenceNo: generateReferenceNo(records.length + index),
      borrowerType: verifiedRole,
      purposeCategory,
      itemId: line.item.id,
      itemCode: line.item.code,
      itemName: line.item.name,
      quantity: line.quantity,
      borrowerName:
        verifiedRole === 'organisasi_mahasiswa'
          ? trimmedPenanggungJawab
          : activeUser.name,
      borrowerNim:
        verifiedRole === 'organisasi_mahasiswa'
          ? trimmedNimPenanggungJawab
          : activeUser.nim,
      contactPhone:
        verifiedRole === 'organisasi_mahasiswa' ? trimmedContactPhone : '',
      ...(verifiedRole === 'pj_mahasiswa'
        ? {
            prodi: activeUser.prodi ?? 'RPL',
            kelas: trimmedKelas,
            ruangan: trimmedRuangan,
          }
        : {
            namaOrganisasi: organizationName,
            namaKegiatan: trimmedNamaKegiatan,
            lokasiKegiatan: trimmedLokasiKegiatan,
            nomorSurat: trimmedNomorSurat,
            dokumenSuratName: detailValues.dokumenSurat?.name,
          }),
      tanggalPinjam,
      jamMulai: detailValues.jamMulai,
      tanggalKembali,
      jamSelesai: detailValues.jamSelesai,
      notes: detailValues.notes.trim(),
      status: 'menunggu',
      createdAt: new Date().toISOString(),
    }));

    const nextItems = items.map((item) => {
      const line = selectedLines.find((entry) => entry.item.id === item.id);
      if (!line) {
        return item;
      }

      return {
        ...item,
        availableStock: Math.max(0, item.availableStock - line.quantity),
      };
    });
    const nextRecords = [...newRecords, ...records];

    const submittedJamMulai = detailValues.jamMulai;
    const submittedJamSelesai = detailValues.jamSelesai;
    const submittedItems = selectedLines.map((line) => ({
      id: line.item.id,
      name: line.item.name,
      quantity: line.quantity,
    }));
    const summaryMeta =
      verifiedRole === 'pj_mahasiswa'
        ? `Kelas ${trimmedKelas} · ${trimmedRuangan}`
        : `${trimmedNamaKegiatan} · ${trimmedLokasiKegiatan}`;

    setItems(nextItems);
    setRecords(nextRecords);
    saveLoanState(nextItems, nextRecords);
    setErrors({});
    setModalError(null);
    setSubmissionSuccess({
      message: `${newRecords.length} pengajuan peminjaman (${totalUnits} unit) berhasil dikirim dan menunggu persetujuan admin.`,
      items: submittedItems,
      jamMulai: submittedJamMulai,
      jamSelesai: submittedJamSelesai,
      summaryMeta,
    });
  }

  return {
    verifiedRole,
    activeUser,
    lines,
    selectedLines,
    totalUnits,
    minDate: todayDate,
    tanggalPinjam,
    tanggalKembali,
    isScheduleValid,
    isDetailOpen,
    detailValues,
    errors,
    modalError,
    submissionSuccess,
    updateQuantity,
    removeItem,
    openDetail,
    closeDetail,
    dismissSubmissionSuccess,
    updateDetailField,
    handleSubmit,
  };
}
