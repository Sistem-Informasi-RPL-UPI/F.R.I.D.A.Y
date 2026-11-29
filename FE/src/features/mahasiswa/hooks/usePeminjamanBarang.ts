import { useEffect, useState, type FormEvent } from 'react';
import {
  createDefaultFormValues,
  generateReferenceNo,
  getBorrowerLabel,
  getPurposeCategory,
  getPurposeLabel,
  loadLoanState,
  saveLoanState,
  validateLoanForm,
  type BorrowerType,
  type ItemLoanRecord,
  type LoanFormErrors,
  type LoanFormValues,
  type LoanItem,
  type LoanItemId,
  type LoanPurposeCategory,
} from '../data/peminjamanBarang';

export type RecordFilter = 'all' | LoanPurposeCategory;

export interface PageFeedback {
  tone: 'success' | 'info';
  message: string;
}

export function usePeminjamanBarang() {
  const [initialState] = useState(() => loadLoanState());
  const [items, setItems] = useState<LoanItem[]>(initialState.items);
  const [records, setRecords] = useState<ItemLoanRecord[]>(
    initialState.records,
  );
  const [formValues, setFormValues] = useState<LoanFormValues>(() =>
    createDefaultFormValues('pj_mahasiswa', 'hdmi'),
  );
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [errors, setErrors] = useState<LoanFormErrors>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [pageFeedback, setPageFeedback] = useState<PageFeedback | null>(null);
  const [filter, setFilter] = useState<RecordFilter>('all');

  useEffect(() => {
    if (!isFormModalOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsFormModalOpen(false);
        setErrors({});
        setModalError(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFormModalOpen]);

  const selectedItem = items.find((item) => item.id === formValues.itemId);
  const activePurpose = getPurposeCategory(formValues.borrowerType);
  const maxAllowedForSelected = selectedItem
    ? Math.min(
        selectedItem.availableStock,
        selectedItem.maxPerLoan[formValues.borrowerType],
      )
    : 1;

  const totalAvailableUnits = items.reduce(
    (sum, item) => sum + item.availableStock,
    0,
  );
  const activeLoansCount = records.filter(
    (r) => r.status === 'menunggu' || r.status === 'disetujui',
  ).length;
  const pendingLoansCount = records.filter(
    (r) => r.status === 'menunggu',
  ).length;

  const filteredRecords =
    filter === 'all'
      ? records
      : records.filter((record) => record.purposeCategory === filter);

  const kuliahCount = records.filter(
    (r) => r.purposeCategory === 'kuliah',
  ).length;
  const kegiatanCount = records.filter(
    (r) => r.purposeCategory === 'kegiatan',
  ).length;

  function updateField<K extends keyof LoanFormValues>(
    field: K,
    value: LoanFormValues[K],
  ) {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setModalError(null);
  }

  function handleRoleChange(nextRole: BorrowerType) {
    setFormValues((prev) => {
      const item = items.find((entry) => entry.id === prev.itemId);
      const maxAllowed = item ? item.maxPerLoan[nextRole] : 1;
      const currentQty = Number(prev.quantity);
      const clampedQty =
        Number.isInteger(currentQty) && currentQty > maxAllowed
          ? String(Math.max(1, maxAllowed))
          : prev.quantity;

      return {
        ...prev,
        borrowerType: nextRole,
        quantity: clampedQty,
      };
    });
    setErrors({});
    setModalError(null);
  }

  function handleItemSelectInForm(itemId: LoanItemId) {
    const targetItem = items.find((entry) => entry.id === itemId);
    if (!targetItem || targetItem.availableStock === 0) {
      return;
    }

    setFormValues((prev) => {
      const maxForRole = Math.min(
        targetItem.availableStock,
        targetItem.maxPerLoan[prev.borrowerType],
      );
      const currentQty = Number(prev.quantity);
      const nextQty =
        Number.isInteger(currentQty) && currentQty >= 1
          ? String(Math.min(currentQty, Math.max(1, maxForRole)))
          : '1';
      return {
        ...prev,
        itemId,
        quantity: nextQty,
      };
    });

    setErrors((prev) => {
      if (!prev.itemId && !prev.quantity) return prev;
      const next = { ...prev };
      delete next.itemId;
      delete next.quantity;
      return next;
    });
    setModalError(null);
  }

  function handleOpenLoanModal(itemId: LoanItemId) {
    const targetItem = items.find((entry) => entry.id === itemId);
    if (!targetItem || targetItem.availableStock === 0) {
      return;
    }

    handleItemSelectInForm(itemId);
    setErrors({});
    setModalError(null);
    setIsFormModalOpen(true);
  }

  function handleCloseModal() {
    setIsFormModalOpen(false);
    setErrors({});
    setModalError(null);
  }

  function handleResetForm() {
    setFormValues((prev) =>
      createDefaultFormValues(prev.borrowerType, prev.itemId),
    );
    setErrors({});
    setModalError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validateLoanForm(formValues, selectedItem);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setModalError(
        'Lengkapi seluruh kolom wajib dan periksa kesesuaian jumlah serta jadwal peminjaman.',
      );
      return;
    }

    if (!selectedItem) {
      return;
    }

    const quantity = Number(formValues.quantity);
    const purposeCategory = getPurposeCategory(formValues.borrowerType);
    const referenceNo = generateReferenceNo(records.length);

    const newRecord: ItemLoanRecord = {
      id: `loan-${Date.now()}-${records.length + 1}`,
      referenceNo,
      borrowerType: formValues.borrowerType,
      purposeCategory,
      itemId: selectedItem.id,
      itemCode: selectedItem.code,
      itemName: selectedItem.name,
      quantity,
      borrowerName: formValues.borrowerName.trim(),
      borrowerNim: formValues.borrowerNim.trim(),
      contactPhone: formValues.contactPhone.trim(),
      tanggalPinjam: formValues.tanggalPinjam,
      jamMulai: formValues.jamMulai,
      tanggalKembali:
        formValues.borrowerType === 'pj_mahasiswa'
          ? formValues.tanggalPinjam
          : formValues.tanggalKembali,
      jamSelesai: formValues.jamSelesai,
      notes: formValues.notes.trim(),
      status: 'menunggu',
      createdAt: new Date().toISOString(),
      ...(formValues.borrowerType === 'pj_mahasiswa'
        ? {
            prodi: formValues.prodi.trim(),
            kelas: formValues.kelas.trim(),
            mataKuliah: formValues.mataKuliah.trim(),
            dosenPengampu: formValues.dosenPengampu.trim(),
            ruangan: formValues.ruangan.trim(),
          }
        : {
            namaOrganisasi: formValues.namaOrganisasi.trim(),
            namaKegiatan: formValues.namaKegiatan.trim(),
            lokasiKegiatan: formValues.lokasiKegiatan.trim(),
            nomorSurat: formValues.nomorSurat.trim(),
          }),
    };

    const nextItems = items.map((item) =>
      item.id === selectedItem.id
        ? {
            ...item,
            availableStock: Math.max(0, item.availableStock - quantity),
          }
        : item,
    );
    const nextRecords = [newRecord, ...records];

    setItems(nextItems);
    setRecords(nextRecords);
    saveLoanState(nextItems, nextRecords);

    const nextDefault = createDefaultFormValues(
      formValues.borrowerType,
      selectedItem.id,
    );
    setFormValues({
      ...nextDefault,
      borrowerName: formValues.borrowerName,
      borrowerNim: formValues.borrowerNim,
      contactPhone: formValues.contactPhone,
    });
    setErrors({});
    setModalError(null);
    setIsFormModalOpen(false);
    setPageFeedback({
      tone: 'success',
      message: `Pengajuan ${referenceNo} untuk ${quantity} unit ${selectedItem.name} (${getBorrowerLabel(formValues.borrowerType)} — ${getPurposeLabel(purposeCategory)}) berhasil dikirim dan menunggu persetujuan.`,
    });
  }

  function handleCancelLoan(recordId: string) {
    const target = records.find((r) => r.id === recordId);
    if (!target || target.status !== 'menunggu') {
      return;
    }

    const nextRecords = records.map((r) =>
      r.id === recordId ? { ...r, status: 'dibatalkan' as const } : r,
    );
    const nextItems = items.map((item) =>
      item.id === target.itemId
        ? {
            ...item,
            availableStock: Math.min(
              item.totalStock,
              item.availableStock + target.quantity,
            ),
          }
        : item,
    );

    setRecords(nextRecords);
    setItems(nextItems);
    saveLoanState(nextItems, nextRecords);
    setPageFeedback({
      tone: 'info',
      message: `Pengajuan ${target.referenceNo} (${target.itemName}) dibatalkan dan stok unit dikembalikan.`,
    });
  }

  return {
    items,
    records,
    formValues,
    isFormModalOpen,
    errors,
    modalError,
    pageFeedback,
    filter,
    selectedItem,
    activePurpose,
    maxAllowedForSelected,
    totalAvailableUnits,
    activeLoansCount,
    pendingLoansCount,
    filteredRecords,
    kuliahCount,
    kegiatanCount,
    setFilter,
    updateField,
    handleRoleChange,
    handleItemSelectInForm,
    handleOpenLoanModal,
    handleCloseModal,
    handleResetForm,
    handleSubmit,
    handleCancelLoan,
  };
}
