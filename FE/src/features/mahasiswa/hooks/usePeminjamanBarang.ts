import { useEffect, useState, type FormEvent } from 'react';
import {
  createDefaultFormValues,
  DEMO_VERIFIED_USERS,
  generateReferenceNo,
  getBorrowerLabel,
  getPurposeCategory,
  getPurposeLabel,
  getVisibleItemsForRole,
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

export function usePeminjamanBarang(
  initialVerifiedRole: BorrowerType = 'pj_mahasiswa',
) {
  const [initialState] = useState(() => loadLoanState());
  const [items, setItems] = useState<LoanItem[]>(initialState.items);
  const [records, setRecords] = useState<ItemLoanRecord[]>(
    initialState.records,
  );
  const [verifiedRole, setVerifiedRole] =
    useState<BorrowerType>(initialVerifiedRole);
  const [formValues, setFormValues] = useState<LoanFormValues>(() =>
    createDefaultFormValues(initialVerifiedRole, 'hdmi'),
  );
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [errors, setErrors] = useState<LoanFormErrors>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [pageFeedback, setPageFeedback] = useState<PageFeedback | null>(null);
  const [catalogFilter, setCatalogFilter] = useState<RecordFilter>('all');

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

  const activeUser = DEMO_VERIFIED_USERS[verifiedRole];
  const visibleItems = getVisibleItemsForRole(items, verifiedRole);
  const selectedItem = visibleItems.find(
    (item) => item.id === formValues.itemId,
  );
  const activePurpose = getPurposeCategory(verifiedRole);
  const maxAllowedForSelected = selectedItem
    ? Math.min(
        selectedItem.availableStock,
        selectedItem.maxPerLoan[verifiedRole],
      )
    : 1;

  const totalAvailableUnits = visibleItems.reduce(
    (sum, item) => sum + item.availableStock,
    0,
  );
  const userRecords = records.filter(
    (record) => record.borrowerType === verifiedRole,
  );
  const activeLoansCount = userRecords.filter(
    (r) => r.status === 'menunggu' || r.status === 'disetujui',
  ).length;
  const pendingLoansCount = userRecords.filter(
    (r) => r.status === 'menunggu',
  ).length;

  function handleSwitchVerifiedUser(nextRole: BorrowerType) {
    setVerifiedRole(nextRole);
    setCatalogFilter('all');
    setIsFormModalOpen(false);
    setErrors({});
    setModalError(null);
    setPageFeedback(null);
    setFormValues(createDefaultFormValues(nextRole, 'hdmi'));
  }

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

  function handleItemSelectInForm(itemId: LoanItemId) {
    const targetItem = visibleItems.find((entry) => entry.id === itemId);
    if (!targetItem || targetItem.availableStock === 0) {
      return;
    }

    setFormValues((prev) => {
      const maxForRole = Math.min(
        targetItem.availableStock,
        targetItem.maxPerLoan[verifiedRole],
      );
      const currentQty = Number(prev.quantity);
      const nextQty =
        Number.isInteger(currentQty) && currentQty >= 1
          ? String(Math.min(currentQty, Math.max(1, maxForRole)))
          : '1';
      return {
        ...prev,
        borrowerType: verifiedRole,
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
    const targetItem = visibleItems.find((entry) => entry.id === itemId);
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
    setFormValues((prev) => createDefaultFormValues(verifiedRole, prev.itemId));
    setErrors({});
    setModalError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentValues: LoanFormValues = {
      ...formValues,
      borrowerType: verifiedRole,
    };
    const validationErrors = validateLoanForm(currentValues, selectedItem);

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

    const quantity = Number(currentValues.quantity);
    const purposeCategory = getPurposeCategory(verifiedRole);
    const referenceNo = generateReferenceNo(records.length);

    const newRecord: ItemLoanRecord = {
      id: `loan-${Date.now()}-${records.length + 1}`,
      referenceNo,
      borrowerType: verifiedRole,
      purposeCategory,
      itemId: selectedItem.id,
      itemCode: selectedItem.code,
      itemName: selectedItem.name,
      quantity,
      borrowerName: currentValues.borrowerName.trim(),
      borrowerNim: currentValues.borrowerNim.trim(),
      contactPhone: currentValues.contactPhone.trim(),
      tanggalPinjam: currentValues.tanggalPinjam,
      jamMulai: currentValues.jamMulai,
      tanggalKembali:
        verifiedRole === 'pj_mahasiswa'
          ? currentValues.tanggalPinjam
          : currentValues.tanggalKembali,
      jamSelesai: currentValues.jamSelesai,
      notes: currentValues.notes.trim(),
      status: 'menunggu',
      createdAt: new Date().toISOString(),
      ...(verifiedRole === 'pj_mahasiswa'
        ? {
            prodi: currentValues.prodi.trim(),
            kelas: currentValues.kelas.trim(),
            mataKuliah: currentValues.mataKuliah.trim(),
            dosenPengampu: currentValues.dosenPengampu.trim(),
            ruangan: currentValues.ruangan.trim(),
          }
        : {
            namaOrganisasi: currentValues.namaOrganisasi.trim(),
            namaKegiatan: currentValues.namaKegiatan.trim(),
            lokasiKegiatan: currentValues.lokasiKegiatan.trim(),
            nomorSurat: currentValues.nomorSurat.trim(),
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

    const nextDefault = createDefaultFormValues(verifiedRole, selectedItem.id);
    setFormValues({
      ...nextDefault,
      borrowerName: currentValues.borrowerName,
      borrowerNim: currentValues.borrowerNim,
      contactPhone: currentValues.contactPhone,
    });
    setErrors({});
    setModalError(null);
    setIsFormModalOpen(false);
    setPageFeedback({
      tone: 'success',
      message: `Pengajuan ${referenceNo} untuk ${quantity} unit ${selectedItem.name} (${getBorrowerLabel(verifiedRole)} — ${getPurposeLabel(purposeCategory)}) berhasil dikirim dan menunggu persetujuan.`,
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
    activeUser,
    verifiedRole,
    visibleItems,
    userRecords,
    formValues,
    isFormModalOpen,
    errors,
    modalError,
    pageFeedback,
    catalogFilter,
    selectedItem,
    activePurpose,
    maxAllowedForSelected,
    totalAvailableUnits,
    activeLoansCount,
    pendingLoansCount,
    setCatalogFilter,
    handleSwitchVerifiedUser,
    updateField,
    handleItemSelectInForm,
    handleOpenLoanModal,
    handleCloseModal,
    handleResetForm,
    handleSubmit,
    handleCancelLoan,
  };
}
