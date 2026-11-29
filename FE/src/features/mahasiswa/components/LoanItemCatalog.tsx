import { Badge, Button, Card } from '../../../shared/ui';
import {
  getBorrowerLabel,
  type BorrowerType,
  type LoanItem,
  type LoanItemId,
} from '../data/peminjamanBarang';

export interface LoanItemCatalogProps {
  items: readonly LoanItem[];
  borrowerType: BorrowerType;
  activeModalItemId: LoanItemId | null;
  onOpenLoanModal: (itemId: LoanItemId) => void;
}

export function LoanItemCatalog({
  items,
  borrowerType,
  activeModalItemId,
  onOpenLoanModal,
}: LoanItemCatalogProps) {
  return (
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
          const isSelectedInModal = activeModalItemId === item.id;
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
                  <div className="mhs-loan-item-card__icon" aria-hidden="true">
                    <i className={item.iconClass} />
                  </div>
                  <Badge tone={stockTone}>{stockLabel}</Badge>
                </div>

                <div className="mhs-loan-item-card__body">
                  <span className="mhs-loan-item-card__code">{item.code}</span>
                  <h5 className="mhs-loan-item-card__title">{item.name}</h5>
                  <p className="mhs-loan-item-card__subtitle">
                    {item.subtitle}
                  </p>
                  <p className="mhs-loan-item-card__desc">{item.description}</p>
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
                    <span>Batas {getBorrowerLabel(borrowerType)}</span>
                    <strong>Maks. {item.maxPerLoan[borrowerType]} unit</strong>
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  disabled={isOutOfStock}
                  onClick={() => onOpenLoanModal(item.id)}
                >
                  {isOutOfStock ? 'Tidak Tersedia' : `Pinjam ${item.name}`}
                </Button>
              </Card>
            </div>
          );
        })}
      </div>
    </section>
  );
}
