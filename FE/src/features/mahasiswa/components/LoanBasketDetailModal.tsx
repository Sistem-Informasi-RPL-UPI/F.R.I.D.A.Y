import type { FormEvent } from 'react';
import { Alert, Badge, Button, FormField, Input } from '../../../shared/ui';
import type {
  BasketDetailErrors,
  BasketDetailValues,
  BasketLine,
} from '../hooks/useLoanBasket';

export interface LoanBasketDetailModalProps {
  lines: readonly BasketLine[];
  totalUnits: number;
  periodeLabel: string;
  values: BasketDetailValues;
  errors: BasketDetailErrors;
  modalError: string | null;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onUpdateField: <K extends keyof BasketDetailValues>(
    field: K,
    value: BasketDetailValues[K],
  ) => void;
}

export function LoanBasketDetailModal({
  lines,
  totalUnits,
  periodeLabel,
  values,
  errors,
  modalError,
  onClose,
  onSubmit,
  onUpdateField,
}: LoanBasketDetailModalProps) {
  return (
    <div className="ds-modal-backdrop" onClick={onClose}>
      <div
        className="ds-modal mhs-basket-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="basket-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mhs-basket-modal__header">
          <div>
            <span className="mhs-basket-modal__eyebrow">LANGKAH 2 DARI 3</span>
            <h2 id="basket-detail-title" className="mhs-basket-modal__title">
              Detail peminjaman
            </h2>
            <p className="mhs-basket-modal__subtitle">
              Lengkapi jadwal dan keperluan sebelum mengirim permintaan.
            </p>
          </div>
          <button
            type="button"
            className="mhs-basket-modal__close"
            aria-label="Tutup detail peminjaman"
            onClick={onClose}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>

        <div className="mhs-basket-modal__summary">
          <div className="mhs-basket-modal__items">
            {lines.map((line) => (
              <Badge
                key={line.item.id}
                tone="primary"
                className="mhs-basket-modal__item"
              >
                <i className={line.item.iconClass} aria-hidden="true" />
                {line.item.name}
                <strong>{line.quantity} unit</strong>
              </Badge>
            ))}
          </div>
          <div className="mhs-basket-modal__meta">
            {lines.length} barang · {totalUnits} unit · {periodeLabel}
          </div>
        </div>

        {modalError ? (
          <Alert tone="danger" className="mhs-basket-modal__alert">
            {modalError}
          </Alert>
        ) : null}

        <form onSubmit={onSubmit} noValidate>
          <div className="mhs-basket-modal__grid">
            <FormField
              id="basket-kelas"
              label="Kelas / Angkatan *"
              error={errors.kelas}
            >
              <Input
                id="basket-kelas"
                placeholder="Contoh: 4A"
                value={values.kelas}
                hasError={Boolean(errors.kelas)}
                onChange={(event) => onUpdateField('kelas', event.target.value)}
              />
            </FormField>

            <FormField
              id="basket-ruangan"
              label="Ruangan Kuliah *"
              error={errors.ruangan}
            >
              <Input
                id="basket-ruangan"
                placeholder="Contoh: Lab Multimedia (R.12)"
                value={values.ruangan}
                hasError={Boolean(errors.ruangan)}
                onChange={(event) =>
                  onUpdateField('ruangan', event.target.value)
                }
              />
            </FormField>

            <FormField
              id="basket-jam-mulai"
              label="Jam Mulai *"
              error={errors.jamMulai}
            >
              <Input
                id="basket-jam-mulai"
                type="time"
                value={values.jamMulai}
                hasError={Boolean(errors.jamMulai)}
                onChange={(event) =>
                  onUpdateField('jamMulai', event.target.value)
                }
              />
            </FormField>

            <FormField
              id="basket-jam-selesai"
              label="Jam Selesai *"
              error={errors.jamSelesai}
            >
              <Input
                id="basket-jam-selesai"
                type="time"
                value={values.jamSelesai}
                hasError={Boolean(errors.jamSelesai)}
                onChange={(event) =>
                  onUpdateField('jamSelesai', event.target.value)
                }
              />
            </FormField>

            <div className="mhs-basket-modal__span-2">
              <FormField
                id="basket-notes"
                label="Catatan Tambahan (Opsional)"
                error={errors.notes}
              >
                <textarea
                  id="basket-notes"
                  rows={3}
                  className="ds-input mhs-basket-modal__textarea"
                  placeholder="Contoh: Mohon sertakan tas penyimpanan dan kabel daya."
                  value={values.notes}
                  onChange={(event) =>
                    onUpdateField('notes', event.target.value)
                  }
                />
              </FormField>
            </div>
          </div>

          <div className="mhs-basket-modal__actions">
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" variant="primary">
              Kirim permintaan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
