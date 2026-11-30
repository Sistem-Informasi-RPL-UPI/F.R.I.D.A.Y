import type { FormEvent } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';
import type { VerifiedBorrowerUser } from '../data/peminjamanBarang';
import type {
  BasketDetailErrors,
  BasketDetailValues,
  BasketLine,
} from '../hooks/useLoanBasket';
import { LoanItemIllustration } from './LoanItemIllustration';

export interface LoanBasketDetailModalProps {
  activeUser: VerifiedBorrowerUser;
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
  activeUser,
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
    <section
      className="mhs-basket-detail-page"
      aria-labelledby="basket-detail-title"
    >
      <div className="mhs-basket-detail__back">
        <Button variant="outline" size="sm" onClick={onClose}>
          <i className="bi bi-arrow-left" aria-hidden="true" />
          <span>Kembali ke Katalog</span>
        </Button>
      </div>

      <header className="mhs-basket-heading">
        <h1 id="basket-detail-title" className="mhs-basket-title">
          Detail Peminjaman
        </h1>
        <p className="mhs-basket-subtitle">
          Lengkapi jadwal dan keperluan kuliah sebelum mengirim permintaan.
        </p>
      </header>

      <div className="mhs-basket-layout">
        <Card className="mhs-basket-detail-card">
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
                  onChange={(event) =>
                    onUpdateField('kelas', event.target.value)
                  }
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
                Kembali
              </Button>
              <Button type="submit" variant="primary">
                Kirim permintaan
              </Button>
            </div>
          </form>
        </Card>

        <aside
          className="ds-card mhs-basket-detail-summary"
          aria-label="Ringkasan pengajuan"
        >
          <h2 className="mhs-basket-summary__title">Ringkasan Pengajuan</h2>
          <p className="mhs-basket-summary__subtitle">
            {lines.length} barang · {totalUnits} unit · {periodeLabel}
          </p>

          <div className="mhs-basket-summary__divider" />

          <ul
            className="mhs-basket-summary__items"
            aria-label="Barang yang diajukan"
          >
            {lines.map((line) => (
              <li key={line.item.id} className="mhs-basket-summary__item">
                <div
                  className={`mhs-basket-summary__thumb mhs-basket-thumb--${line.item.mediaTone}`}
                >
                  <LoanItemIllustration illustration={line.item.illustration} />
                </div>
                <div className="mhs-basket-summary__item-body">
                  <span className="mhs-basket-summary__item-name">
                    {line.item.name}
                  </span>
                  <div className="mhs-basket-summary__item-controls">
                    <Badge tone="primary">{line.quantity} unit</Badge>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mhs-basket-summary__divider" />

          <dl className="mhs-basket-detail-meta">
            <div>
              <dt>Tanggal</dt>
              <dd>{periodeLabel}</dd>
            </div>
            <div>
              <dt>Peminjam</dt>
              <dd>
                {activeUser.name} ({activeUser.nim})
              </dd>
            </div>
            <div>
              <dt>Program Studi</dt>
              <dd>{activeUser.prodi ?? 'RPL'}</dd>
            </div>
            <div>
              <dt>Total Barang</dt>
              <dd>{totalUnits} Item</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
