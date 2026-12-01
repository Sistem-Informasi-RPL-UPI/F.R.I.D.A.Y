import { useEffect, useState, type FormEvent } from 'react';
import {
  DEMO_VERIFIED_USERS,
  generateReferenceNo,
  getAvailableStockForDate,
  loadLoanState,
  PJ_BASKET_ITEM_IDS,
  saveLoanState,
  type ItemLoanRecord,
  type LoanItem,
  type LoanItemId,
} from '../data/peminjamanBarang';

export const MAX_BASKET_NOTES_LENGTH = 500;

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
  kelas: string;
  ruangan: string;
  jamMulai: string;
  jamSelesai: string;
}

function createDefaultEntries(items: readonly LoanItem[]): BasketEntry[] {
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
): number {
  return availableOnDate > 0
    ? Math.min(availableOnDate, item.maxPerLoan.pj_mahasiswa)
    : 0;
}

export function useLoanBasket() {
  const [initialState] = useState(() => loadLoanState());
  const [items, setItems] = useState<LoanItem[]>(initialState.items);
  const [records, setRecords] = useState<ItemLoanRecord[]>(
    initialState.records,
  );
  const [entries, setEntries] = useState<BasketEntry[]>(() =>
    createDefaultEntries(initialState.items),
  );
  const [tanggalPinjam] = useState<string>(() => getTodayIsoDate());
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailValues, setDetailValues] = useState<BasketDetailValues>({
    kelas: '',
    ruangan: '',
    jamMulai: '08:00',
    jamSelesai: '10:00',
    notes: '',
  });
  const [errors, setErrors] = useState<BasketDetailErrors>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [submissionSuccess, setSubmissionSuccess] =
    useState<BasketSubmissionSuccess | null>(null);

  const isScheduleValid = Boolean(tanggalPinjam);
  const tanggalKembali = tanggalPinjam;

  const lines: BasketLine[] = entries.flatMap((entry) => {
    const item = items.find((candidate) => candidate.id === entry.itemId);
    if (!item) {
      return [];
    }

    const availableOnDate = getAvailableStockForDate(
      item,
      records,
      tanggalPinjam,
    );
    const maxQuantity = getMaxBasketQuantity(item, availableOnDate);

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

  function dismissSubmissionSuccess() {
    setSubmissionSuccess(null);
    setIsDetailOpen(false);
    setEntries((previous) =>
      previous.map((entry) => ({ ...entry, quantity: 0 })),
    );
    setDetailValues({
      kelas: '',
      ruangan: '',
      jamMulai: '08:00',
      jamSelesai: '10:00',
      notes: '',
    });
    setErrors({});
    setModalError(null);
  }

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
  }, [submissionSuccess]);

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
          tanggalPinjam,
        );
        const maxQuantity = getMaxBasketQuantity(item, availableOnDate);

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
    const nextValue = (
      field === 'notes' && typeof value === 'string'
        ? value.slice(0, MAX_BASKET_NOTES_LENGTH)
        : value
    ) as BasketDetailValues[K];

    setDetailValues((previous) => ({ ...previous, [field]: nextValue }));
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

    if (!detailValues.kelas.trim()) {
      validationErrors.kelas = 'Kelas wajib diisi.';
    }

    if (!detailValues.ruangan.trim()) {
      validationErrors.ruangan = 'Ruangan kuliah wajib diisi.';
    }

    if (!detailValues.jamMulai) {
      validationErrors.jamMulai = 'Jam mulai wajib diisi.';
    }

    if (!detailValues.jamSelesai) {
      validationErrors.jamSelesai = 'Jam selesai wajib diisi.';
    } else if (
      detailValues.jamMulai &&
      detailValues.jamSelesai <= detailValues.jamMulai
    ) {
      validationErrors.jamSelesai =
        'Jam selesai harus lebih akhir dari jam mulai.';
    }

    if (detailValues.notes.length > MAX_BASKET_NOTES_LENGTH) {
      validationErrors.notes = `Catatan maksimal ${MAX_BASKET_NOTES_LENGTH} karakter.`;
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setModalError('Lengkapi detail peminjaman sebelum mengirim permintaan.');
      return;
    }

    const activeUser = DEMO_VERIFIED_USERS.pj_mahasiswa;
    const newRecords: ItemLoanRecord[] = selectedLines.map((line, index) => ({
      id: `loan-${Date.now()}-${records.length + index + 1}`,
      referenceNo: generateReferenceNo(records.length + index),
      borrowerType: 'pj_mahasiswa',
      purposeCategory: 'kuliah',
      itemId: line.item.id,
      itemCode: line.item.code,
      itemName: line.item.name,
      quantity: line.quantity,
      borrowerName: activeUser.name,
      borrowerNim: activeUser.nim,
      contactPhone: '',
      prodi: activeUser.prodi ?? 'RPL',
      kelas: detailValues.kelas.trim(),
      ruangan: detailValues.ruangan.trim(),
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

    const submittedKelas = detailValues.kelas.trim();
    const submittedRuangan = detailValues.ruangan.trim();
    const submittedJamMulai = detailValues.jamMulai;
    const submittedJamSelesai = detailValues.jamSelesai;
    const submittedItems = selectedLines.map((line) => ({
      id: line.item.id,
      name: line.item.name,
      quantity: line.quantity,
    }));

    setItems(nextItems);
    setRecords(nextRecords);
    saveLoanState(nextItems, nextRecords);
    setErrors({});
    setModalError(null);
    setSubmissionSuccess({
      message: `${newRecords.length} pengajuan peminjaman (${totalUnits} unit) berhasil dikirim dan menunggu persetujuan admin.`,
      items: submittedItems,
      kelas: submittedKelas,
      ruangan: submittedRuangan,
      jamMulai: submittedJamMulai,
      jamSelesai: submittedJamSelesai,
    });
  }

  return {
    activeUser: DEMO_VERIFIED_USERS.pj_mahasiswa,
    lines,
    selectedLines,
    totalUnits,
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
