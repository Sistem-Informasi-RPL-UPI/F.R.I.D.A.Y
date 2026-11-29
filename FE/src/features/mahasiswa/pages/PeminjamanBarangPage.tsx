import { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';
import {
  createDefaultFormValues,
  generateReferenceNo,
  getBorrowerLabel,
  getPurposeCategory,
  getPurposeLabel,
  getStatusMeta,
  loadLoanState,
  PRODI_OPTIONS,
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

type RecordFilter = 'all' | LoanPurposeCategory;

export function PeminjamanBarangPage() {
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
  const [pageFeedback, setPageFeedback] = useState<{
    tone: 'success' | 'info';
    message: string;
  } | null>(null);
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

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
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

  return (
    <div className="mhs-loan-page">
      {/* Header */}
      <header className="mhs-loan-header">
        <div>
          <h3 className="mhs-loan-header__title">
            Peminjaman Barang &amp; Sarana Kampus
          </h3>
          <p className="mhs-loan-header__desc">
            Ajukan peminjaman Kabel HDMI, Proyektor, dan Speaker untuk PJ
            Mahasiswa (kebutuhan kuliah) atau Organisasi Mahasiswa (kebutuhan
            kegiatan).
          </p>
        </div>
        <div className="mhs-loan-header__badges">
          <Badge tone="primary">3 Inventaris Aktif</Badge>
          <Badge tone="secondary">Lab &amp; Logistik RPL</Badge>
        </div>
      </header>

      {/* Ringkasan Statistik */}
      <section className="mhs-loan-stats" aria-label="Ringkasan Inventaris">
        <Card className="mhs-loan-stat-card">
          <span className="mhs-loan-stat-card__label">Jenis Barang</span>
          <strong className="mhs-loan-stat-card__value">{items.length}</strong>
          <span className="mhs-loan-stat-card__hint">
            HDMI, Proyektor, Speaker
          </span>
        </Card>
        <Card className="mhs-loan-stat-card">
          <span className="mhs-loan-stat-card__label">Unit Tersedia</span>
          <strong className="mhs-loan-stat-card__value">
            {totalAvailableUnits}
          </strong>
          <span className="mhs-loan-stat-card__hint">
            Siap dipinjam hari ini
          </span>
        </Card>
        <Card className="mhs-loan-stat-card">
          <span className="mhs-loan-stat-card__label">Peminjaman Aktif</span>
          <strong className="mhs-loan-stat-card__value">
            {activeLoansCount}
          </strong>
          <span className="mhs-loan-stat-card__hint">
            Menunggu &amp; disetujui
          </span>
        </Card>
        <Card className="mhs-loan-stat-card">
          <span className="mhs-loan-stat-card__label">
            Menunggu Persetujuan
          </span>
          <strong className="mhs-loan-stat-card__value">
            {pendingLoansCount}
          </strong>
          <span className="mhs-loan-stat-card__hint">
            Verifikasi admin logistik
          </span>
        </Card>
      </section>

      {pageFeedback ? (
        <Alert tone={pageFeedback.tone}>{pageFeedback.message}</Alert>
      ) : null}

      {/* Pemilih Kategori Peminjam */}
      <section aria-label="Kategori Peminjam dan Kebutuhan">
        <Card>
          <div className="mhs-loan-section-head">
            <div>
              <h4 className="mhs-loan-section-head__title">
                1. Pilih Peran Peminjam &amp; Jenis Kebutuhan
              </h4>
              <p className="mhs-loan-section-head__desc">
                Formulir dan batas maksimal unit menyesuaikan peran peminjam.
              </p>
            </div>
          </div>

          <div
            className="mhs-loan-role-grid"
            role="tablist"
            aria-label="Pilih Peran Peminjam"
          >
            <button
              type="button"
              role="tab"
              aria-selected={formValues.borrowerType === 'pj_mahasiswa'}
              className={`mhs-loan-role-card ${
                formValues.borrowerType === 'pj_mahasiswa'
                  ? 'mhs-loan-role-card--active'
                  : ''
              }`}
              onClick={() => handleRoleChange('pj_mahasiswa')}
            >
              <div className="mhs-loan-role-card__top">
                <span className="mhs-loan-role-card__icon" aria-hidden="true">
                  <i className="bi bi-mortarboard" />
                </span>
                <Badge tone="primary">Kebutuhan Kuliah</Badge>
              </div>
              <strong className="mhs-loan-role-card__title">
                PJ Mahasiswa
              </strong>
              <p className="mhs-loan-role-card__desc">
                Untuk penanggung jawab kelas/praktikum. Wajib mencantumkan mata
                kuliah, dosen pengampu, dan ruangan; dikembalikan di hari yang
                sama.
              </p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={formValues.borrowerType === 'organisasi_mahasiswa'}
              className={`mhs-loan-role-card ${
                formValues.borrowerType === 'organisasi_mahasiswa'
                  ? 'mhs-loan-role-card--active mhs-loan-role-card--org'
                  : ''
              }`}
              onClick={() => handleRoleChange('organisasi_mahasiswa')}
            >
              <div className="mhs-loan-role-card__top">
                <span className="mhs-loan-role-card__icon" aria-hidden="true">
                  <i className="bi bi-people" />
                </span>
                <Badge tone="secondary">Kebutuhan Kegiatan</Badge>
              </div>
              <strong className="mhs-loan-role-card__title">
                Organisasi Mahasiswa
              </strong>
              <p className="mhs-loan-role-card__desc">
                Untuk HIMA, BEM, atau UKM. Wajib mencantumkan nama organisasi,
                nama kegiatan, lokasi acara, dan nomor surat izin kegiatan.
              </p>
            </button>
          </div>

          <Alert tone="info" className="mhs-loan-policy-alert">
            {formValues.borrowerType === 'pj_mahasiswa' ? (
              <span>
                <strong>Mode PJ Mahasiswa (Kebutuhan Kuliah):</strong>{' '}
                Peminjaman dipakai selama jam perkuliahan/praktikum dan wajib
                dikembalikan pada hari yang sama setelah kelas selesai.
              </span>
            ) : (
              <span>
                <strong>Mode Organisasi Mahasiswa (Kebutuhan Kegiatan):</strong>{' '}
                Mendukung peminjaman lintas hari sesuai jadwal kegiatan dengan
                menyertakan nomor surat/proposal yang berlaku.
              </span>
            )}
          </Alert>
        </Card>
      </section>

      {/* Katalog 3 Barang */}
      <section aria-label="Katalog Barang Tersedia">
        <div className="mhs-loan-section-head mhs-loan-section-head--standalone">
          <div>
            <h4 className="mhs-loan-section-head__title">
              2. Pilih Barang yang Akan Dipinjam
            </h4>
            <p className="mhs-loan-section-head__desc">
              Klik tombol pinjam pada Kabel HDMI, Proyektor, atau Speaker untuk
              membuka popup formulir pengajuan.
            </p>
          </div>
        </div>

        <div className="ds-grid">
          {items.map((item) => {
            const isSelectedInModal =
              isFormModalOpen && formValues.itemId === item.id;
            const isOutOfStock = item.availableStock === 0;
            const stockTone = isOutOfStock
              ? 'danger'
              : item.availableStock <= 2
                ? 'accent'
                : 'success';
            const stockLabel = isOutOfStock
              ? 'Stok Habis'
              : item.availableStock <= 2
                ? 'Stok Terbatas'
                : 'Tersedia';

            return (
              <div key={item.id} className="ds-col-4">
                <Card
                  className={`mhs-loan-item-card ${
                    isSelectedInModal ? 'mhs-loan-item-card--selected' : ''
                  }`}
                >
                  <div className="mhs-loan-item-card__head">
                    <div
                      className="mhs-loan-item-card__icon"
                      aria-hidden="true"
                    >
                      <i className={item.iconClass} />
                    </div>
                    <Badge tone={stockTone}>{stockLabel}</Badge>
                  </div>

                  <div className="mhs-loan-item-card__body">
                    <span className="mhs-loan-item-card__code">
                      {item.code}
                    </span>
                    <h5 className="mhs-loan-item-card__title">{item.name}</h5>
                    <p className="mhs-loan-item-card__subtitle">
                      {item.subtitle}
                    </p>
                    <p className="mhs-loan-item-card__desc">
                      {item.description}
                    </p>
                  </div>

                  <div className="mhs-loan-item-card__meta">
                    <div className="mhs-loan-item-card__meta-row">
                      <span>Stok tersedia</span>
                      <strong>
                        {item.availableStock} / {item.totalStock} unit
                      </strong>
                    </div>
                    <div className="mhs-loan-item-card__meta-row">
                      <span>Lokasi ambil</span>
                      <span>{item.location}</span>
                    </div>
                    <div className="mhs-loan-item-card__meta-row">
                      <span>
                        Batas {getBorrowerLabel(formValues.borrowerType)}
                      </span>
                      <strong>
                        Maks. {item.maxPerLoan[formValues.borrowerType]} unit
                      </strong>
                    </div>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isOutOfStock}
                    onClick={() => handleOpenLoanModal(item.id)}
                  >
                    {isOutOfStock ? 'Tidak Tersedia' : `Pinjam ${item.name}`}
                  </Button>
                </Card>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daftar Pengajuan Peminjaman */}
      <section aria-label="Daftar Pengajuan Peminjaman Barang">
        <Card>
          <div className="mhs-loan-list-header">
            <div>
              <h4 className="mhs-loan-section-head__title">
                Daftar Pengajuan Peminjaman Barang
              </h4>
              <p className="mhs-loan-section-head__desc">
                Pantau pengajuan kebutuhan kuliah maupun kegiatan organisasi.
              </p>
            </div>

            <div
              className="mhs-loan-filters"
              role="group"
              aria-label="Filter Keperluan Peminjaman"
            >
              <Button
                variant={filter === 'all' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setFilter('all')}
              >
                Semua ({records.length})
              </Button>
              <Button
                variant={filter === 'kuliah' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setFilter('kuliah')}
              >
                Kebutuhan Kuliah ({kuliahCount})
              </Button>
              <Button
                variant={filter === 'kegiatan' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setFilter('kegiatan')}
              >
                Kebutuhan Kegiatan ({kegiatanCount})
              </Button>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <p className="mhs-loan-empty-state">
              Belum ada pengajuan peminjaman pada kategori ini.
            </p>
          ) : (
            <div className="ds-table-wrap">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>No. Referensi</th>
                    <th>Barang &amp; Unit</th>
                    <th>Peminjam &amp; Kebutuhan</th>
                    <th>Detail Keperluan</th>
                    <th>Jadwal</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => {
                    const statusMeta = getStatusMeta(record.status);
                    return (
                      <tr key={record.id}>
                        <td>
                          <span className="mhs-loan-ref">
                            {record.referenceNo}
                          </span>
                        </td>
                        <td>
                          <strong>{record.itemName}</strong>
                          <div className="mhs-loan-meta-text">
                            {record.quantity} unit • {record.itemCode}
                          </div>
                        </td>
                        <td>
                          <div>
                            <strong>{record.borrowerName}</strong> (
                            {record.borrowerNim})
                          </div>
                          <div className="mhs-loan-role-badges">
                            <Badge
                              tone={
                                record.purposeCategory === 'kuliah'
                                  ? 'primary'
                                  : 'secondary'
                              }
                            >
                              {getPurposeLabel(record.purposeCategory)}
                            </Badge>
                            <span className="mhs-loan-meta-text">
                              {getBorrowerLabel(record.borrowerType)}
                            </span>
                          </div>
                        </td>
                        <td>
                          {record.purposeCategory === 'kuliah' ? (
                            <div>
                              <strong>{record.mataKuliah}</strong> (
                              {record.prodi} {record.kelas})
                              <div className="mhs-loan-meta-text">
                                {record.dosenPengampu} • {record.ruangan}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <strong>{record.namaOrganisasi}</strong> —{' '}
                              {record.namaKegiatan}
                              <div className="mhs-loan-meta-text">
                                {record.lokasiKegiatan} • Surat:{' '}
                                {record.nomorSurat}
                              </div>
                            </div>
                          )}
                        </td>
                        <td>
                          <div>
                            {record.tanggalPinjam} ({record.jamMulai})
                          </div>
                          <div className="mhs-loan-meta-text">
                            s/d {record.tanggalKembali} ({record.jamSelesai})
                          </div>
                        </td>
                        <td>
                          <Badge tone={statusMeta.tone}>
                            {statusMeta.label}
                          </Badge>
                        </td>
                        <td>
                          {record.status === 'menunggu' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleCancelLoan(record.id)}
                            >
                              Batalkan
                            </Button>
                          ) : (
                            <span className="mhs-loan-meta-text">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>

      {/* Modal Popup Formulir Pengajuan Peminjaman */}
      {isFormModalOpen && selectedItem ? (
        <div className="ds-modal-backdrop" onClick={handleCloseModal}>
          <div
            className="ds-modal mhs-loan-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="loan-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mhs-loan-modal__header">
              <div className="mhs-loan-modal__header-meta">
                <h4
                  id="loan-modal-title"
                  className="mhs-loan-section-head__title"
                >
                  Formulir Peminjaman — {selectedItem.name}
                </h4>
                <Badge
                  tone={
                    formValues.borrowerType === 'pj_mahasiswa'
                      ? 'primary'
                      : 'secondary'
                  }
                >
                  {getBorrowerLabel(formValues.borrowerType)} •{' '}
                  {getPurposeLabel(activePurpose)}
                </Badge>
              </div>
              <button
                type="button"
                className="mhs-loan-modal__close"
                aria-label="Tutup formulir"
                onClick={handleCloseModal}
              >
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
            </div>

            <div
              className="mhs-loan-modal__role-bar"
              role="group"
              aria-label="Ubah Peran Peminjam"
            >
              <span className="mhs-loan-meta-text">Kategori peminjam:</span>
              <div className="mhs-loan-modal__role-actions">
                <Button
                  size="sm"
                  variant={
                    formValues.borrowerType === 'pj_mahasiswa'
                      ? 'primary'
                      : 'outline'
                  }
                  onClick={() => handleRoleChange('pj_mahasiswa')}
                >
                  PJ Mahasiswa (Kuliah)
                </Button>
                <Button
                  size="sm"
                  variant={
                    formValues.borrowerType === 'organisasi_mahasiswa'
                      ? 'primary'
                      : 'outline'
                  }
                  onClick={() => handleRoleChange('organisasi_mahasiswa')}
                >
                  Organisasi Mahasiswa (Kegiatan)
                </Button>
              </div>
            </div>

            {modalError ? (
              <Alert tone="danger" className="mhs-loan-feedback">
                {modalError}
              </Alert>
            ) : null}

            <form onSubmit={handleSubmit} noValidate>
              <div className="mhs-loan-form-grid">
                <FormField
                  id="loan-item-select"
                  label="Barang yang Dipinjam *"
                  error={errors.itemId}
                >
                  <select
                    id="loan-item-select"
                    className={`ds-select ${errors.itemId ? 'ds-input--error' : ''}`}
                    value={formValues.itemId}
                    onChange={(e) =>
                      handleItemSelectInForm(e.target.value as LoanItemId)
                    }
                  >
                    {items.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                        disabled={item.availableStock === 0}
                      >
                        {item.name} ({item.code}) — Sisa {item.availableStock}{' '}
                        unit
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField
                  id="loan-quantity"
                  label={`Jumlah Unit (Maks. ${Math.max(1, maxAllowedForSelected)}) *`}
                  error={errors.quantity}
                >
                  <Input
                    id="loan-quantity"
                    type="number"
                    min={1}
                    max={Math.max(1, maxAllowedForSelected)}
                    value={formValues.quantity}
                    hasError={Boolean(errors.quantity)}
                    onChange={(e) => updateField('quantity', e.target.value)}
                  />
                </FormField>

                <FormField
                  id="loan-borrower-name"
                  label={
                    formValues.borrowerType === 'pj_mahasiswa'
                      ? 'Nama Lengkap PJ Mahasiswa *'
                      : 'Nama Penanggung Jawab Organisasi *'
                  }
                  error={errors.borrowerName}
                >
                  <Input
                    id="loan-borrower-name"
                    placeholder="Contoh: Alya Rahmadani"
                    value={formValues.borrowerName}
                    hasError={Boolean(errors.borrowerName)}
                    onChange={(e) =>
                      updateField('borrowerName', e.target.value)
                    }
                  />
                </FormField>

                <FormField
                  id="loan-borrower-nim"
                  label="NIM Peminjam *"
                  error={errors.borrowerNim}
                >
                  <Input
                    id="loan-borrower-nim"
                    placeholder="Contoh: 2201024"
                    value={formValues.borrowerNim}
                    hasError={Boolean(errors.borrowerNim)}
                    onChange={(e) => updateField('borrowerNim', e.target.value)}
                  />
                </FormField>

                <FormField
                  id="loan-contact-phone"
                  label="No. HP / WhatsApp *"
                  error={errors.contactPhone}
                >
                  <Input
                    id="loan-contact-phone"
                    type="tel"
                    placeholder="Contoh: 081234567890"
                    value={formValues.contactPhone}
                    hasError={Boolean(errors.contactPhone)}
                    onChange={(e) =>
                      updateField('contactPhone', e.target.value)
                    }
                  />
                </FormField>

                {formValues.borrowerType === 'pj_mahasiswa' ? (
                  <>
                    <FormField
                      id="loan-prodi"
                      label="Program Studi *"
                      error={errors.prodi}
                    >
                      <select
                        id="loan-prodi"
                        className={`ds-select ${errors.prodi ? 'ds-input--error' : ''}`}
                        value={formValues.prodi}
                        onChange={(e) => updateField('prodi', e.target.value)}
                      >
                        {PRODI_OPTIONS.map((prodi) => (
                          <option key={prodi} value={prodi}>
                            {prodi}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField
                      id="loan-kelas"
                      label="Kelas / Angkatan *"
                      error={errors.kelas}
                    >
                      <Input
                        id="loan-kelas"
                        placeholder="Contoh: 4A"
                        value={formValues.kelas}
                        hasError={Boolean(errors.kelas)}
                        onChange={(e) => updateField('kelas', e.target.value)}
                      />
                    </FormField>

                    <FormField
                      id="loan-mata-kuliah"
                      label="Mata Kuliah *"
                      error={errors.mataKuliah}
                    >
                      <Input
                        id="loan-mata-kuliah"
                        placeholder="Contoh: Pemrograman Web"
                        value={formValues.mataKuliah}
                        hasError={Boolean(errors.mataKuliah)}
                        onChange={(e) =>
                          updateField('mataKuliah', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-dosen"
                      label="Dosen Pengampu *"
                      error={errors.dosenPengampu}
                    >
                      <Input
                        id="loan-dosen"
                        placeholder="Contoh: Dr. Raden Budiarto"
                        value={formValues.dosenPengampu}
                        hasError={Boolean(errors.dosenPengampu)}
                        onChange={(e) =>
                          updateField('dosenPengampu', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-ruangan"
                      label="Ruangan Kuliah *"
                      error={errors.ruangan}
                    >
                      <Input
                        id="loan-ruangan"
                        placeholder="Contoh: R.204 / Lab RPL 1"
                        value={formValues.ruangan}
                        hasError={Boolean(errors.ruangan)}
                        onChange={(e) => updateField('ruangan', e.target.value)}
                      />
                    </FormField>

                    <FormField
                      id="loan-tanggal-pinjam"
                      label="Tanggal Kuliah *"
                      error={errors.tanggalPinjam}
                    >
                      <Input
                        id="loan-tanggal-pinjam"
                        type="date"
                        value={formValues.tanggalPinjam}
                        hasError={Boolean(errors.tanggalPinjam)}
                        onChange={(e) => {
                          updateField('tanggalPinjam', e.target.value);
                          updateField('tanggalKembali', e.target.value);
                        }}
                      />
                    </FormField>

                    <FormField
                      id="loan-jam-mulai"
                      label="Jam Mulai *"
                      error={errors.jamMulai}
                    >
                      <Input
                        id="loan-jam-mulai"
                        type="time"
                        value={formValues.jamMulai}
                        hasError={Boolean(errors.jamMulai)}
                        onChange={(e) =>
                          updateField('jamMulai', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-jam-selesai"
                      label="Jam Selesai (Pengembalian Hari Sama) *"
                      error={errors.jamSelesai}
                    >
                      <Input
                        id="loan-jam-selesai"
                        type="time"
                        value={formValues.jamSelesai}
                        hasError={Boolean(errors.jamSelesai)}
                        onChange={(e) =>
                          updateField('jamSelesai', e.target.value)
                        }
                      />
                    </FormField>
                  </>
                ) : (
                  <>
                    <FormField
                      id="loan-nama-organisasi"
                      label="Nama Organisasi (HIMA / BEM / UKM) *"
                      error={errors.namaOrganisasi}
                    >
                      <Input
                        id="loan-nama-organisasi"
                        placeholder="Contoh: HIMARPL"
                        value={formValues.namaOrganisasi}
                        hasError={Boolean(errors.namaOrganisasi)}
                        onChange={(e) =>
                          updateField('namaOrganisasi', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-nama-kegiatan"
                      label="Nama Kegiatan *"
                      error={errors.namaKegiatan}
                    >
                      <Input
                        id="loan-nama-kegiatan"
                        placeholder="Contoh: Seminar Nasional Teknologi"
                        value={formValues.namaKegiatan}
                        hasError={Boolean(errors.namaKegiatan)}
                        onChange={(e) =>
                          updateField('namaKegiatan', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-lokasi-kegiatan"
                      label="Lokasi Kegiatan *"
                      error={errors.lokasiKegiatan}
                    >
                      <Input
                        id="loan-lokasi-kegiatan"
                        placeholder="Contoh: Aula Barat UPI Cibiru"
                        value={formValues.lokasiKegiatan}
                        hasError={Boolean(errors.lokasiKegiatan)}
                        onChange={(e) =>
                          updateField('lokasiKegiatan', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-nomor-surat"
                      label="Nomor Surat / Proposal Kegiatan *"
                      error={errors.nomorSurat}
                    >
                      <Input
                        id="loan-nomor-surat"
                        placeholder="Contoh: 031/SU/HIMARPL/VI/2025"
                        value={formValues.nomorSurat}
                        hasError={Boolean(errors.nomorSurat)}
                        onChange={(e) =>
                          updateField('nomorSurat', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-tanggal-pinjam"
                      label="Tanggal Mulai Kegiatan *"
                      error={errors.tanggalPinjam}
                    >
                      <Input
                        id="loan-tanggal-pinjam"
                        type="date"
                        value={formValues.tanggalPinjam}
                        hasError={Boolean(errors.tanggalPinjam)}
                        onChange={(e) =>
                          updateField('tanggalPinjam', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-jam-mulai"
                      label="Jam Mulai *"
                      error={errors.jamMulai}
                    >
                      <Input
                        id="loan-jam-mulai"
                        type="time"
                        value={formValues.jamMulai}
                        hasError={Boolean(errors.jamMulai)}
                        onChange={(e) =>
                          updateField('jamMulai', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-tanggal-kembali"
                      label="Tanggal Pengembalian *"
                      error={errors.tanggalKembali}
                    >
                      <Input
                        id="loan-tanggal-kembali"
                        type="date"
                        value={formValues.tanggalKembali}
                        hasError={Boolean(errors.tanggalKembali)}
                        onChange={(e) =>
                          updateField('tanggalKembali', e.target.value)
                        }
                      />
                    </FormField>

                    <FormField
                      id="loan-jam-selesai"
                      label="Jam Pengembalian *"
                      error={errors.jamSelesai}
                    >
                      <Input
                        id="loan-jam-selesai"
                        type="time"
                        value={formValues.jamSelesai}
                        hasError={Boolean(errors.jamSelesai)}
                        onChange={(e) =>
                          updateField('jamSelesai', e.target.value)
                        }
                      />
                    </FormField>
                  </>
                )}

                <div className="mhs-loan-form-span-2">
                  <FormField
                    id="loan-notes"
                    label="Catatan Tambahan (Opsional)"
                    error={errors.notes}
                  >
                    <textarea
                      id="loan-notes"
                      rows={3}
                      className="ds-input mhs-loan-textarea"
                      placeholder="Contoh: Mohon sertakan kabel ekstensi atau konverter bila tersedia."
                      value={formValues.notes}
                      onChange={(e) => updateField('notes', e.target.value)}
                    />
                  </FormField>
                </div>
              </div>

              <div className="mhs-loan-form-actions">
                <Button variant="outline" onClick={handleCloseModal}>
                  Batal
                </Button>
                <Button variant="outline" onClick={handleResetForm}>
                  Reset
                </Button>
                <Button type="submit" variant="primary">
                  Ajukan Peminjaman
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
