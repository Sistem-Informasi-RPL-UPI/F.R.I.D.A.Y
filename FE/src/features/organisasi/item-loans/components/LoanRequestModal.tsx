import type { FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  Alert,
  Badge,
  Dialog,
  DialogContent,
  DialogTitle,
  FormField,
  Input,
  PillButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui';
import {
  getBorrowerLabel,
  getPurposeCategory,
  getPurposeLabel,
  type LoanFormErrors,
  type LoanFormValues,
  type LoanItem,
  type LoanItemId,
} from '@/shared/item-loans/demoData';
import { LoanFormFieldsKegiatan } from './LoanFormFieldsKegiatan';
import { LoanFormFieldsKuliah } from './LoanFormFieldsKuliah';
import { LoanItemIcon } from './LoanItemIcon';

export interface LoanRequestModalProps {
  items: readonly LoanItem[];
  selectedItem: LoanItem;
  formValues: LoanFormValues;
  errors: LoanFormErrors;
  modalError: string | null;
  maxAllowedQuantity: number;
  onClose: () => void;
  onReset: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onItemChange: (itemId: LoanItemId) => void;
  onUpdateField: <K extends keyof LoanFormValues>(
    field: K,
    value: LoanFormValues[K],
  ) => void;
}

export function LoanRequestModal({
  items,
  selectedItem,
  formValues,
  errors,
  modalError,
  maxAllowedQuantity,
  onClose,
  onReset,
  onSubmit,
  onItemChange,
  onUpdateField,
}: LoanRequestModalProps) {
  const activePurpose = getPurposeCategory(formValues.borrowerType);
  const isPjMahasiswa = formValues.borrowerType === 'pj_mahasiswa';

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-labelledby="loan-modal-title"
        className="mhs-loan-modal"
      >
        <div className="mhs-loan-modal__header">
          <div className="mhs-loan-modal__title-wrap">
            <div className="mhs-loan-modal__icon" aria-hidden="true">
              <LoanItemIcon itemId={selectedItem.id} size={20} />
            </div>
            <div className="mhs-loan-modal__header-meta">
              <DialogTitle
                id="loan-modal-title"
                className="mhs-loan-modal__title"
              >
                Formulir Peminjaman — {selectedItem.name}
              </DialogTitle>
              <Badge tone={isPjMahasiswa ? 'primary' : 'secondary'}>
                {getBorrowerLabel(formValues.borrowerType)} •{' '}
                {getPurposeLabel(activePurpose)}
              </Badge>
            </div>
          </div>
          <button
            type="button"
            className="mhs-loan-modal__close"
            aria-label="Tutup formulir"
            onClick={onClose}
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="mhs-loan-modal__info-strip">
          <span>
            Stok tersedia: <strong>{selectedItem.availableStock}</strong> /{' '}
            {selectedItem.totalStock} unit
          </span>
          <span>•</span>
          <span>
            Maks. per pengajuan: <strong>{maxAllowedQuantity} unit</strong>
          </span>
          <span>•</span>
          <span>{selectedItem.location}</span>
        </div>

        {modalError ? (
          <Alert tone="danger" className="mhs-loan-feedback">
            {modalError}
          </Alert>
        ) : null}

        <form onSubmit={onSubmit} noValidate>
          <div className="mhs-loan-form-grid">
            <FormField
              id="loan-item-select"
              label="Barang yang Dipinjam *"
              error={errors.itemId}
            >
              {isPjMahasiswa ? (
                <Input
                  id="loan-item-select"
                  value={`${selectedItem.name} (${selectedItem.code})`}
                  readOnly
                />
              ) : (
                <Select
                  value={formValues.itemId}
                  onValueChange={(val) => {
                    if (val) onItemChange(val as LoanItemId);
                  }}
                >
                  <SelectTrigger
                    id="loan-item-select"
                    aria-label="Barang yang Dipinjam *"
                    className={errors.itemId ? 'border-danger' : undefined}
                  >
                    <SelectValue>
                      {(val: string | null) => {
                        const matched = items.find((item) => item.id === val);
                        return matched
                          ? `${matched.name} (${matched.code}) — Sisa ${matched.availableStock} unit`
                          : '';
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((item) => (
                      <SelectItem
                        key={item.id}
                        value={item.id}
                        disabled={item.availableStock === 0}
                      >
                        {item.name} ({item.code}) — Sisa {item.availableStock}{' '}
                        unit
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>

            <FormField
              id="loan-quantity"
              label={`Jumlah Unit (Maks. ${Math.max(1, maxAllowedQuantity)}) *`}
              error={errors.quantity}
            >
              <Input
                id="loan-quantity"
                type="number"
                min={1}
                max={Math.max(1, maxAllowedQuantity)}
                value={formValues.quantity}
                hasError={Boolean(errors.quantity)}
                onChange={(e) => onUpdateField('quantity', e.target.value)}
              />
            </FormField>

            <FormField
              id="loan-borrower-name"
              label={
                isPjMahasiswa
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
                readOnly={isPjMahasiswa}
                onChange={(e) => onUpdateField('borrowerName', e.target.value)}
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
                readOnly={isPjMahasiswa}
                onChange={(e) => onUpdateField('borrowerNim', e.target.value)}
              />
            </FormField>

            {!isPjMahasiswa ? (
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
                    onUpdateField('contactPhone', e.target.value)
                  }
                />
              </FormField>
            ) : null}

            {isPjMahasiswa ? (
              <LoanFormFieldsKuliah
                values={formValues}
                errors={errors}
                onUpdateField={onUpdateField}
              />
            ) : (
              <LoanFormFieldsKegiatan
                values={formValues}
                errors={errors}
                onUpdateField={onUpdateField}
              />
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
                  onChange={(e) => onUpdateField('notes', e.target.value)}
                />
              </FormField>
            </div>
          </div>

          <div className="mhs-loan-form-actions">
            <PillButton variant="outline" onClick={onClose}>
              Batal
            </PillButton>
            <PillButton variant="outline" onClick={onReset}>
              Reset
            </PillButton>
            <PillButton type="submit" variant="primary">
              Ajukan Peminjaman
            </PillButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
