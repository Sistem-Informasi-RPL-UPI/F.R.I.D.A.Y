import { useEffect, useState, type FormEvent } from 'react';
import {
  DEFAULT_BASKET_TANGGAL_KEMBALI,
  DEFAULT_BASKET_TANGGAL_PINJAM,
  DEMO_VERIFIED_USERS,
  generateReferenceNo,
  loadLoanState,
  PJ_BASKET_ITEM_IDS,
  saveLoanState,
  type ItemLoanRecord,
  type LoanItem,
  type LoanItemId,
} from '../data/peminjamanBarang';

export interface BasketEntry {
  itemId: LoanItemId;
  quantity: number;
}

export interface BasketLine {
  item: LoanItem;
  quantity: number;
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

export interface BasketFeedback {
  tone: 'success' | 'info' | 'danger';
  message: string;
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

export function getMaxBasketQuantity(item: LoanItem): number {
  return item.availableStock > 0
    ? Math.min(item.availableStock, item.maxPerLoan.pj_mahasiswa)
    : 0;
}

export function countLoanDays(
  tanggalPinjam: string,
  tanggalKembali: string,
): number {
  const start = Date.parse(`${tanggalPinjam}T00:00:00`);
  const end = Date.parse(`${tanggalKembali}T00:00:00`);

  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return 0;
  }

  return Math.max(1, Math.round((end - start) / 86_400_000));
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
  const [tanggalPinjam, setTanggalPinjam] = useState(
    DEFAULT_BASKET_TANGGAL_PINJAM,
  );
  const [tanggalKembali, setTanggalKembali] = useState(
    DEFAULT_BASKET_TANGGAL_KEMBALI,
  );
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
  const [pageFeedback, setPageFeedback] = useState<BasketFeedback | null>(null);

  const lines: BasketLine[] = entries.flatMap((entry) => {
    const item = items.find((candidate) => candidate.id === entry.itemId);
    return item ? [{ item, quantity: entry.quantity }] : [];
  });
  const selectedLines = lines.filter((line) => line.quantity > 0);
  const totalUnits = selectedLines.reduce(
    (total, line) => total + line.quantity,
    0,
  );
  const isScheduleValid =
    Boolean(tanggalPinjam) &&
    Boolean(tanggalKembali) &&
    tanggalKembali >= tanggalPinjam;
  const durationDays = isScheduleValid
    ? countLoanDays(tanggalPinjam, tanggalKembali)
    : 0;

  useEffect(() => {
    if (!isDetailOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsDetailOpen(false);
        setErrors({});
        setModalError(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDetailOpen]);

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

        return {
          ...entry,
          quantity: Math.min(
            getMaxBasketQuantity(item),
            Math.max(0, nextQuantity),
          ),
        };
      }),
    );
    setPageFeedback(null);
  }

  function removeItem(itemId: LoanItemId) {
    setEntries((previous) =>
      previous.filter((entry) => entry.itemId !== itemId),
    );
    setPageFeedback(null);
  }

  function changeTanggalPinjam(value: string) {
    setTanggalPinjam(value);
    if (tanggalKembali < value) {
      setTanggalKembali(value);
    }
  }

  function changeTanggalKembali(value: string) {
    setTanggalKembali(value);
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
    setDetailValues((previous) => ({ ...previous, [field]: value }));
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
      setModalError(
        'Tanggal kembali tidak boleh lebih awal dari tanggal pinjam.',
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

    setItems(nextItems);
    setRecords(nextRecords);
    saveLoanState(nextItems, nextRecords);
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
    setIsDetailOpen(false);
    setPageFeedback({
      tone: 'success',
      message: `${newRecords.length} pengajuan peminjaman (${totalUnits} unit) berhasil dikirim dan menunggu persetujuan admin.`,
    });
  }

  return {
    activeUser: DEMO_VERIFIED_USERS.pj_mahasiswa,
    lines,
    selectedLines,
    totalUnits,
    tanggalPinjam,
    tanggalKembali,
    durationDays,
    isScheduleValid,
    isDetailOpen,
    detailValues,
    errors,
    modalError,
    pageFeedback,
    updateQuantity,
    removeItem,
    changeTanggalPinjam,
    changeTanggalKembali,
    openDetail,
    closeDetail,
    updateDetailField,
    handleSubmit,
  };
}
