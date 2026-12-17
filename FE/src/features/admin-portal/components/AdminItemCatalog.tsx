import {
  AlertTriangle,
  Edit3,
  MapPin,
  PackagePlus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/shared/components';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Textarea,
  type BadgeTone,
} from '@/shared/ui';
import {
  createNewLoanItem,
  updateExistingLoanItem,
  validateAdminItemForm,
  type AdminItemFormData,
  type AdminItemFormErrors,
  type LoanItem,
} from '@/shared/item-loans/demoData';
import { cn } from '@/shared/lib/utils';

const STOCK_TONES: Record<AdminStockTone, { label: string; tone: BadgeTone }> =
  {
    danger: { label: 'Stok Habis', tone: 'danger' },
    accent: { label: 'Stok Terbatas', tone: 'accent' },
    success: { label: 'Tersedia', tone: 'success' },
  };

export type AdminStockTone = 'danger' | 'accent' | 'success';

function getStockTone(item: LoanItem): AdminStockTone {
  if (item.availableStock <= 0) {
    return 'danger';
  }
  if (item.availableStock <= 2) {
    return 'accent';
  }
  return 'success';
}

export type AdminItemFormMode =
  | {
      type: 'create';
    }
  | {
      type: 'edit';
      item: LoanItem;
    };

function toFormData(item: LoanItem): AdminItemFormData {
  return {
    code: item.code,
    name: item.name,
    subtitle: item.subtitle,
    description: item.description,
    location: item.location,
    purposeCategory: item.purposeCategory,
    categoryLabel: item.categoryLabel,
    mediaTone: item.mediaTone,
    illustration: item.illustration,
    totalStock: item.totalStock,
    availableStock: item.availableStock,
    condition: item.condition,
    maxPerLoan: { ...item.maxPerLoan },
    iconClass: item.iconClass,
  };
}

export interface AdminItemCatalogProps {
  items: LoanItem[];
  onSave: (items: LoanItem[]) => void;
  onCreateItem?: (form: AdminItemFormData) => Promise<boolean>;
  onUpdateItem?: (item: LoanItem, form: AdminItemFormData) => Promise<boolean>;
  onDeleteItem?: (item: LoanItem) => Promise<boolean>;
  isLoading?: boolean;
}

export function AdminItemCatalog({
  items,
  onSave,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  isLoading = false,
}: AdminItemCatalogProps) {
  const [itemSearch, setItemSearch] = useState('');
  const [modalMode, setModalMode] = useState<AdminItemFormMode | null>(null);
  const [form, setForm] = useState<AdminItemFormData | null>(null);
  const [errors, setErrors] = useState<AdminItemFormErrors>({});
  const [itemToDelete, setItemToDelete] = useState<LoanItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const query = itemSearch.trim().toLowerCase();
  const filtered = query
    ? items.filter((item) =>
        [item.name, item.code, item.subtitle, item.categoryLabel, item.location]
          .join(' ')
          .toLowerCase()
          .includes(query),
      )
    : items;

  const totalStock = items.reduce((sum, item) => sum + item.totalStock, 0);
  const availableStock = items.reduce(
    (sum, item) => sum + item.availableStock,
    0,
  );

  const ERROR_FIELDS = [
    'name',
    'code',
    'totalStock',
    'subtitle',
    'description',
    'location',
  ] as const;
  type AdminItemErrorField = (typeof ERROR_FIELDS)[number];

  function updateField<K extends keyof AdminItemFormData>(
    field: K,
    value: AdminItemFormData[K],
  ) {
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
    if ((ERROR_FIELDS as readonly string[]).includes(field)) {
      const errorField = field as AdminItemErrorField;
      setErrors((prev) => {
        if (
          !prev[errorField] &&
          !(field === 'totalStock' && prev.maxPerLoanOrg)
        ) {
          return prev;
        }
        const next = { ...prev };
        delete next[errorField];
        if (field === 'totalStock') {
          delete next.maxPerLoanOrg;
        }
        return next;
      });
    } else if (field === 'maxPerLoan') {
      setErrors((prev) => {
        if (!prev.maxPerLoanOrg) return prev;
        const next = { ...prev };
        delete next.maxPerLoanOrg;
        return next;
      });
    }
  }

  function openCreate() {
    setErrors({});
    setForm({
      code: '',
      name: '',
      subtitle: '',
      description: '',
      location: 'Ruang Logistik & Lab RPL',
      purposeCategory: 'kuliah',
      categoryLabel: 'Umum',
      mediaTone: 'sky',
      illustration: 'projector',
      totalStock: '',
      availableStock: 0,
      condition: 'Baik',
      maxPerLoan: { pj_mahasiswa: 1, organisasi_mahasiswa: 2 },
      iconClass: 'bi bi-box',
    });
    setModalMode({ type: 'create' });
  }

  function openEdit(item: LoanItem) {
    setErrors({});
    setForm(toFormData(item));
    setModalMode({ type: 'edit', item });
  }

  function closeModal() {
    setModalMode(null);
    setForm(null);
    setErrors({});
  }

  async function submitForm() {
    if (!form || !modalMode || isSubmitting) {
      return;
    }

    const existingCodes = items.map((item) => item.code);
    const formErrors = validateAdminItemForm(
      form,
      existingCodes,
      modalMode.type === 'edit' ? modalMode.item.code : undefined,
    );

    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      return;
    }

    if (modalMode.type === 'create') {
      if (onCreateItem) {
        setIsSubmitting(true);
        try {
          const ok = await onCreateItem(form);
          if (ok) {
            closeModal();
          }
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      const newItem = createNewLoanItem(form, existingCodes);
      if (!newItem) {
        return;
      }
      onSave([...items, newItem]);
    } else {
      if (onUpdateItem) {
        setIsSubmitting(true);
        try {
          const ok = await onUpdateItem(modalMode.item, form);
          if (ok) {
            closeModal();
          }
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      const updated = updateExistingLoanItem(modalMode.item, form);
      onSave(items.map((item) => (item.id === updated.id ? updated : item)));
    }

    closeModal();
  }

  function removeItem(itemId: string) {
    const target = items.find((item) => item.id === itemId);
    if (!target) {
      return;
    }

    setItemToDelete(target);
  }

  async function confirmDeleteItem() {
    if (!itemToDelete || isSubmitting) {
      return;
    }

    if (onDeleteItem) {
      setIsSubmitting(true);
      try {
        const ok = await onDeleteItem(itemToDelete);
        if (ok) {
          setItemToDelete(null);
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    onSave(items.filter((item) => item.id !== itemToDelete.id));
    toast.success(
      `Barang "${itemToDelete.name}" berhasil dihapus dari inventaris.`,
    );
    setItemToDelete(null);
  }

  return (
    <>
      <Card className="admin-item-catalog">
        <div className="admin-item-catalog__head">
          <div className="admin-item-catalog__title-wrap">
            <span className="admin-item-catalog__eyebrow">
              INVENTARIS DAPAT DIPINJAM
            </span>
            <h5 className="admin-item-catalog__title">
              Barang Peminjaman &amp; Alat Lab
            </h5>
            <p className="admin-item-catalog__desc">
              Kelola barang yang dapat dipinjamkan agar inventaris selalu
              dinamis: tambah barang baru, ubah stok, atau hapus barang yang
              tidak lagi tersedia.
            </p>
          </div>

          <div className="admin-item-catalog__actions">
            <Input
              className="admin-item-catalog__search"
              placeholder="Cari barang atau kode inventaris..."
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              aria-label="Cari barang"
            />
            <Button variant="primary" size="sm" onClick={openCreate}>
              <PackagePlus size={16} strokeWidth={2.2} aria-hidden="true" />
              Tambah Barang
            </Button>
          </div>
        </div>

        <div className="admin-item-catalog__kpis">
          <div className="admin-item-catalog__kpi">
            <span className="admin-item-catalog__kpi-label">Jenis Barang</span>
            <strong className="admin-item-catalog__kpi-value">
              {items.length}
            </strong>
          </div>
          <div className="admin-item-catalog__kpi">
            <span className="admin-item-catalog__kpi-label">Total Stok</span>
            <strong className="admin-item-catalog__kpi-value">
              {totalStock} unit
            </strong>
          </div>
          <div className="admin-item-catalog__kpi">
            <span className="admin-item-catalog__kpi-label">
              Tersedia untuk Dipinjam
            </span>
            <strong className="admin-item-catalog__kpi-value">
              {availableStock} unit
            </strong>
          </div>
        </div>

        {isLoading ? (
          <Alert tone="info">
            <AlertTitle>Memuat inventaris barang...</AlertTitle>
            <AlertDescription>
              Sedang mengambil daftar barang peminjaman terbaru dari server.
            </AlertDescription>
          </Alert>
        ) : filtered.length === 0 ? (
          <Alert tone="info">
            <AlertTitle>Belum ada barang yang cocok</AlertTitle>
            <AlertDescription>
              Ubah kata kunci pencarian atau tambahkan barang baru ke inventaris
              peminjaman.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="ds-table-wrap">
            <table
              className="ds-table"
              aria-label="Daftar Barang Dapat Dipinjam"
            >
              <thead>
                <tr>
                  <th>Barang</th>
                  <th>Kategori</th>
                  <th>Lokasi</th>
                  <th>Stok</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const stockTone = getStockTone(item);
                  const stockMeta = STOCK_TONES[stockTone];
                  const stockPercent =
                    item.totalStock > 0
                      ? Math.round(
                          (item.availableStock / item.totalStock) * 100,
                        )
                      : 0;

                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                        <div className="admin-item-catalog__cell-sub">
                          {item.code} · {item.subtitle || item.categoryLabel}
                        </div>
                      </td>
                      <td>
                        <span className="admin-item-catalog__category">
                          {item.categoryLabel}
                        </span>
                      </td>
                      <td>
                        <span className="admin-item-catalog__location">
                          <MapPin
                            size={13}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <span>{item.location || '-'}</span>
                        </span>
                      </td>
                      <td>
                        <div className="admin-item-catalog__stock-num">
                          {item.availableStock} / {item.totalStock} unit
                        </div>
                        <div
                          className="admin-item-catalog__stock-bar"
                          aria-hidden="true"
                        >
                          <div
                            className={cn(
                              'admin-item-catalog__stock-bar-fill',
                              `admin-item-catalog__stock-bar-fill--${stockTone}`,
                            )}
                            style={{ width: `${stockPercent}%` }}
                          />
                        </div>
                      </td>
                      <td>
                        <Badge tone={stockMeta.tone}>{stockMeta.label}</Badge>
                      </td>
                      <td>
                        <div className="admin-item-catalog__row-actions">
                          <button
                            type="button"
                            className="admin-item-catalog__icon-btn admin-item-catalog__icon-btn--edit"
                            aria-label={`Ubah ${item.name}`}
                            title="Ubah Data Barang"
                            onClick={() => openEdit(item)}
                          >
                            <Edit3
                              size={15}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            className="admin-item-catalog__icon-btn admin-item-catalog__icon-btn--delete"
                            aria-label={`Hapus ${item.name}`}
                            title="Hapus Barang"
                            onClick={() => removeItem(item.id)}
                          >
                            <Trash2
                              size={15}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog
        open={modalMode !== null}
        onOpenChange={(open) => !open && closeModal()}
      >
        {modalMode !== null && form ? (
          <DialogContent
            className="admin-item-catalog-modal"
            showCloseButton={false}
          >
            <DialogHeader className="admin-item-catalog-modal__header">
              <DialogTitle>
                {modalMode.type === 'create'
                  ? 'Tambah Barang Baru'
                  : `Ubah Barang: ${modalMode.item.name}`}
              </DialogTitle>
              <DialogDescription>
                {modalMode.type === 'create'
                  ? 'Tambah jenis barang baru agar tersedia untuk pengajuan peminjaman organisasi mahasiswa.'
                  : 'Perbarui informasi barang, termasuk stok total dan batas pinjam. Stok tersedia menyesuaikan selisih stok total.'}
              </DialogDescription>
              <button
                type="button"
                className="admin-item-catalog-modal__close"
                aria-label="Tutup formulir"
                onClick={closeModal}
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </DialogHeader>

            {Object.keys(errors).length > 0 ? (
              <Alert tone="danger">
                <AlertTitle>
                  <AlertTriangle
                    className="admin-item-catalog-modal__alert-icon"
                    size={15}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  Periksa kembali data barang
                </AlertTitle>
                <AlertDescription>
                  Lengkapi seluruh kolom wajib tanpa duplikasi kode inventaris
                  atau stok tidak valid.
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="admin-item-catalog-form">
              <FormField
                id="admin-item-name"
                label="Nama Barang *"
                error={errors.name}
              >
                <Input
                  id="admin-item-name"
                  placeholder="cth: Kabel VGA 3 meter"
                  value={form.name}
                  hasError={Boolean(errors.name)}
                  onChange={(e) => updateField('name', e.target.value)}
                />
              </FormField>

              <FormField
                id="admin-item-code"
                label="Kode Inventaris *"
                error={errors.code}
              >
                <Input
                  id="admin-item-code"
                  placeholder="cth: INV-VGA-02"
                  value={form.code}
                  hasError={Boolean(errors.code)}
                  onChange={(e) => updateField('code', e.target.value)}
                />
              </FormField>

              <FormField
                id="admin-item-subtitle"
                label="Subjudul / Spesifikasi"
                error={errors.subtitle}
              >
                <Input
                  id="admin-item-subtitle"
                  placeholder="cth: VGA full-HD · kabel 3 meter"
                  value={form.subtitle}
                  hasError={Boolean(errors.subtitle)}
                  onChange={(e) => updateField('subtitle', e.target.value)}
                />
              </FormField>

              <FormField
                id="admin-item-description"
                label="Deskripsi"
                error={errors.description}
              >
                <Textarea
                  id="admin-item-description"
                  placeholder="Deskripsi singkat kegunaan barang..."
                  value={form.description}
                  hasError={Boolean(errors.description)}
                  onChange={(e) => updateField('description', e.target.value)}
                />
              </FormField>

              <FormField
                id="admin-item-location"
                label="Lokasi Penyimpanan *"
                error={errors.location}
              >
                <Input
                  id="admin-item-location"
                  value={form.location}
                  hasError={Boolean(errors.location)}
                  onChange={(e) => updateField('location', e.target.value)}
                />
              </FormField>

              <FormField
                id="admin-item-stock"
                label="Total Stok (Unit) *"
                error={errors.totalStock}
              >
                <Input
                  id="admin-item-stock"
                  inputMode="numeric"
                  placeholder="cth: 4"
                  value={String(form.totalStock)}
                  hasError={Boolean(errors.totalStock)}
                  onChange={(e) => updateField('totalStock', e.target.value)}
                />
              </FormField>

              <div className="admin-item-catalog-form__limits">
                <span className="admin-item-catalog-form__limits-label">
                  Batas Pinjam Organisasi
                </span>
                <div className="admin-item-catalog-form__limits-row">
                  <FormField
                    id="admin-item-limit-org"
                    label="Organisasi (maks. unit)"
                    error={errors.maxPerLoanOrg}
                  >
                    <Input
                      id="admin-item-limit-org"
                      inputMode="numeric"
                      value={String(form.maxPerLoan.organisasi_mahasiswa)}
                      hasError={Boolean(errors.maxPerLoanOrg)}
                      onChange={(e) =>
                        updateField('maxPerLoan', {
                          ...form.maxPerLoan,
                          organisasi_mahasiswa: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </FormField>
                </div>
                <span className="admin-item-catalog-form__limits-hint">
                  Batas maksimal unit yang dapat dipinjam organisasi dalam satu
                  pengajuan.
                </span>
              </div>
            </div>

            <DialogFooter className="admin-item-catalog-modal__footer">
              <Button
                variant="outline"
                size="sm"
                onClick={closeModal}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void submitForm()}
                disabled={isSubmitting}
              >
                <Save size={15} strokeWidth={2.2} aria-hidden="true" />
                {modalMode.type === 'create'
                  ? 'Simpan Barang Baru'
                  : 'Simpan Perubahan'}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={itemToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setItemToDelete(null);
        }}
        title="Hapus Barang dari Inventaris?"
        description={
          itemToDelete
            ? `Barang "${itemToDelete.name}" (${itemToDelete.code}) akan dihapus permanen dari inventaris peminjaman.`
            : undefined
        }
        tone="destructive"
        confirmLabel="Ya, Hapus Barang"
        cancelLabel="Batal"
        onConfirm={() => void confirmDeleteItem()}
      />
    </>
  );
}
