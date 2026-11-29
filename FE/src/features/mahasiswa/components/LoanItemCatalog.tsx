import { Badge, Button, Card } from '../../../shared/ui';
import {
  getBorrowerLabel,
  getBorrowerTypeForPurpose,
  type LoanItem,
  type LoanItemId,
  type LoanPurposeCategory,
} from '../data/peminjamanBarang';
import type { RecordFilter } from '../hooks/usePeminjamanBarang';

export interface LoanItemCatalogProps {
  items: readonly LoanItem[];
  catalogFilter: RecordFilter;
  activeModalItemId: LoanItemId | null;
  onCatalogFilterChange: (filter: RecordFilter) => void;
  onOpenLoanModal: (itemId: LoanItemId) => void;
}

interface CatalogSectionConfig {
  category: LoanPurposeCategory;
  title: string;
  description: string;
  badgeTone: 'primary' | 'secondary';
  badgeLabel: string;
  items: readonly LoanItem[];
}

export function LoanItemCatalog({
  items,
  catalogFilter,
  activeModalItemId,
  onCatalogFilterChange,
  onOpenLoanModal,
}: LoanItemCatalogProps) {
  const kuliahItems = items.filter((item) => item.purposeCategory === 'kuliah');
  const kegiatanItems = items.filter(
    (item) => item.purposeCategory === 'kegiatan',
  );

  const sections: CatalogSectionConfig[] = [];
  if (catalogFilter === 'all' || catalogFilter === 'kuliah') {
    sections.push({
      category: 'kuliah',
      title: 'Barang Kebutuhan Kuliah',
      description:
        'Kabel HDMI dan Proyektor untuk kebutuhan perkuliahan/praktikum; dikembalikan di hari yang sama.',
      badgeTone: 'primary',
      badgeLabel: 'PJ Mahasiswa',
      items: kuliahItems,
    });
  }
  if (catalogFilter === 'all' || catalogFilter === 'kegiatan') {
    sections.push({
      category: 'kegiatan',
      title: 'Barang Kebutuhan Kegiatan',
      description:
        'Speaker untuk kebutuhan kegiatan HIMA, BEM, atau UKM dengan surat izin kegiatan.',
      badgeTone: 'secondary',
      badgeLabel: 'Organisasi Mahasiswa',
      items: kegiatanItems,
    });
  }

  return (
    <section aria-label="Katalog Barang Tersedia">
      <div className="mhs-loan-list-header">
        <div>
          <h4 className="mhs-loan-section-head__title">
            Pilih Barang yang Akan Dipinjam
          </h4>
          <p className="mhs-loan-section-head__desc">
            Filter barang berdasarkan kebutuhan kuliah atau kegiatan, lalu klik
            tombol pinjam untuk membuka formulir pengajuan.
          </p>
        </div>

        <div
          className="mhs-loan-filters"
          role="group"
          aria-label="Filter Kategori Barang"
        >
          <Button
            variant={catalogFilter === 'all' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onCatalogFilterChange('all')}
          >
            Semua ({items.length})
          </Button>
          <Button
            variant={catalogFilter === 'kuliah' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onCatalogFilterChange('kuliah')}
          >
            Kebutuhan Kuliah ({kuliahItems.length})
          </Button>
          <Button
            variant={catalogFilter === 'kegiatan' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onCatalogFilterChange('kegiatan')}
          >
            Kebutuhan Kegiatan ({kegiatanItems.length})
          </Button>
        </div>
      </div>

      <div className="mhs-loan-catalog-groups">
        {sections.map((section) => {
          const borrowerType = getBorrowerTypeForPurpose(section.category);

          return (
            <div
              key={section.category}
              className="mhs-loan-catalog-group"
              aria-label={section.title}
            >
              <div className="mhs-loan-catalog-group__head">
                <div className="mhs-loan-catalog-group__title-row">
                  <h5 className="mhs-loan-catalog-group__title">
                    {section.title}
                  </h5>
                  <Badge tone={section.badgeTone}>{section.badgeLabel}</Badge>
                </div>
                <p className="mhs-loan-catalog-group__desc">
                  {section.description}
                </p>
              </div>

              <div className="ds-grid">
                {section.items.map((item) => {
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
                          isSelectedInModal
                            ? 'mhs-loan-item-card--selected'
                            : ''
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
                          <h6 className="mhs-loan-item-card__title">
                            {item.name}
                          </h6>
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
                            <span>Batas {getBorrowerLabel(borrowerType)}</span>
                            <strong>
                              Maks. {item.maxPerLoan[borrowerType]} unit
                            </strong>
                          </div>
                        </div>

                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isOutOfStock}
                          onClick={() => onOpenLoanModal(item.id)}
                        >
                          {isOutOfStock
                            ? 'Tidak Tersedia'
                            : `Pinjam ${item.name}`}
                        </Button>
                      </Card>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
