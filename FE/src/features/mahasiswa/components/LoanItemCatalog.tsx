import { Badge, Button, Card } from '../../../shared/ui';
import {
  getBorrowerLabel,
  type BorrowerType,
  type LoanItem,
  type LoanItemId,
} from '../data/peminjamanBarang';

export interface LoanItemCatalogProps {
  items: readonly LoanItem[];
  verifiedRole: BorrowerType;
  activeModalItemId: LoanItemId | null;
  onOpenLoanModal: (itemId: LoanItemId) => void;
}

export function LoanItemCatalog({
  items,
  verifiedRole,
  activeModalItemId,
  onOpenLoanModal,
}: LoanItemCatalogProps) {
  return (
    <section aria-label="Katalog Barang Tersedia">
      <Card className="mhs-loan-surface-card">
        <div className="mhs-loan-section-header">
          <div>
            <span className="mhs-loan-eyebrow">KATALOG INVENTARIS</span>
            <h4 className="mhs-loan-section-title">
              Pilih Barang yang Akan Dipinjam
            </h4>
            <p className="mhs-loan-section-subtitle">
              {verifiedRole === 'pj_mahasiswa'
                ? 'Klik tombol pinjam pada Kabel HDMI atau Proyektor untuk mengisi formulir kebutuhan kuliah.'
                : 'Klik tombol pinjam pada barang yang diinginkan untuk mengisi formulir kebutuhan kegiatan.'}
            </p>
          </div>
        </div>

        <div className="ds-grid">
          {items.map((item) => {
            const isSelectedInModal = activeModalItemId === item.id;
            const isOutOfStock = item.availableStock === 0;
            const stockPercent =
              item.totalStock > 0
                ? Math.round((item.availableStock / item.totalStock) * 100)
                : 0;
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
                    <h6 className="mhs-loan-item-card__title">{item.name}</h6>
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
                    <div className="mhs-loan-stock-bar" aria-hidden="true">
                      <div
                        className="mhs-loan-stock-bar__fill"
                        style={{ width: `${stockPercent}%` }}
                      />
                    </div>
                    <div className="mhs-loan-item-card__meta-row">
                      <span>Lokasi ambil</span>
                      <span>{item.location}</span>
                    </div>
                    <div className="mhs-loan-item-card__meta-row">
                      <span>Batas {getBorrowerLabel(verifiedRole)}</span>
                      <strong>
                        Maks. {item.maxPerLoan[verifiedRole]} unit
                      </strong>
                    </div>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    className="mhs-loan-item-card__btn"
                    disabled={isOutOfStock}
                    onClick={() => onOpenLoanModal(item.id)}
                  >
                    <span>
                      {isOutOfStock ? 'Tidak Tersedia' : `Pinjam ${item.name}`}
                    </span>
                    {!isOutOfStock ? (
                      <i className="bi bi-arrow-right" aria-hidden="true" />
                    ) : null}
                  </Button>
                </Card>
              </div>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
