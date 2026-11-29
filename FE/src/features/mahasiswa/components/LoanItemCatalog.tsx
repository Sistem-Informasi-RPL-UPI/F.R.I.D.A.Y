import { Badge, Button, Card } from '../../../shared/ui';
import {
  getBorrowerLabel,
  type BorrowerType,
  type LoanItem,
  type LoanItemId,
} from '../data/peminjamanBarang';
import type { RecordFilter } from '../hooks/usePeminjamanBarang';

export interface LoanItemCatalogProps {
  items: readonly LoanItem[];
  verifiedRole: BorrowerType;
  catalogFilter: RecordFilter;
  activeModalItemId: LoanItemId | null;
  onCatalogFilterChange: (filter: RecordFilter) => void;
  onOpenLoanModal: (itemId: LoanItemId) => void;
}

interface CatalogSectionConfig {
  key: string;
  title: string;
  description: string;
  badgeTone: 'primary' | 'secondary';
  badgeLabel: string;
  items: readonly LoanItem[];
}

export function LoanItemCatalog({
  items,
  verifiedRole,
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

  if (verifiedRole === 'pj_mahasiswa') {
    sections.push({
      key: 'kuliah',
      title: 'Barang Kebutuhan Kuliah',
      description:
        'Kabel HDMI dan Proyektor tersedia untuk PJ Mahasiswa pada jam perkuliahan/praktikum dan wajib dikembalikan di hari yang sama.',
      badgeTone: 'primary',
      badgeLabel: 'Khusus Kebutuhan Kuliah',
      items: kuliahItems,
    });
  } else {
    if (catalogFilter === 'all' || catalogFilter === 'kuliah') {
      sections.push({
        key: 'kuliah',
        title: 'Perangkat Presentasi (HDMI & Proyektor)',
        description:
          'Perangkat presentasi yang juga dapat dipinjam Organisasi Mahasiswa untuk menunjang kebutuhan kegiatan.',
        badgeTone: 'secondary',
        badgeLabel: 'Dapat Dipinjam untuk Kegiatan',
        items: kuliahItems,
      });
    }
    if (catalogFilter === 'all' || catalogFilter === 'kegiatan') {
      sections.push({
        key: 'kegiatan',
        title: 'Perangkat Audio & Kegiatan (Speaker)',
        description:
          'Perangkat audio khusus kegiatan HIMA, BEM, atau UKM dengan surat izin/proposal kegiatan.',
        badgeTone: 'secondary',
        badgeLabel: 'Kebutuhan Kegiatan',
        items: kegiatanItems,
      });
    }
  }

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
                : 'Filter kategori perangkat di samping, lalu klik tombol pinjam untuk mengisi formulir kebutuhan kegiatan.'}
            </p>
          </div>

          {verifiedRole === 'organisasi_mahasiswa' ? (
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
                Perangkat Kuliah / Presentasi ({kuliahItems.length})
              </Button>
              <Button
                variant={catalogFilter === 'kegiatan' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => onCatalogFilterChange('kegiatan')}
              >
                Perangkat Kegiatan ({kegiatanItems.length})
              </Button>
            </div>
          ) : null}
        </div>

        <div className="mhs-loan-catalog-groups">
          {sections.map((section) => (
            <div
              key={section.key}
              className="mhs-loan-catalog-group--flat"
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
                  const stockPercent =
                    item.totalStock > 0
                      ? Math.round(
                          (item.availableStock / item.totalStock) * 100,
                        )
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
                          <div
                            className="mhs-loan-stock-bar"
                            aria-hidden="true"
                          >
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
                            {isOutOfStock
                              ? 'Tidak Tersedia'
                              : `Pinjam ${item.name}`}
                          </span>
                          {!isOutOfStock ? (
                            <i
                              className="bi bi-arrow-right"
                              aria-hidden="true"
                            />
                          ) : null}
                        </Button>
                      </Card>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </section>
  );
}
