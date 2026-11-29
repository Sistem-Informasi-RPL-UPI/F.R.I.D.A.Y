import { Card } from '../../../shared/ui';

export interface LoanSummaryStatsProps {
  itemCount: number;
  itemNamesHint: string;
  totalAvailableUnits: number;
  activeLoansCount: number;
  pendingLoansCount: number;
}

export function LoanSummaryStats({
  itemCount,
  itemNamesHint,
  totalAvailableUnits,
  activeLoansCount,
  pendingLoansCount,
}: LoanSummaryStatsProps) {
  const stats = [
    {
      id: 'jenis-barang',
      title: 'Jenis Barang',
      count: itemCount,
      subtext: itemNamesHint,
      iconClass: 'bi bi-box-seam',
      tone: 'primary',
    },
    {
      id: 'unit-tersedia',
      title: 'Unit Tersedia',
      count: totalAvailableUnits,
      subtext: 'Siap dipinjam hari ini',
      iconClass: 'bi bi-check-circle',
      tone: 'success',
    },
    {
      id: 'peminjaman-aktif',
      title: 'Peminjaman Aktif',
      count: activeLoansCount,
      subtext: 'Menunggu & disetujui',
      iconClass: 'bi bi-clipboard-check',
      tone: 'info',
    },
    {
      id: 'menunggu-persetujuan',
      title: 'Menunggu Persetujuan',
      count: pendingLoansCount,
      subtext: 'Verifikasi admin logistik',
      iconClass: 'bi bi-clock',
      tone: 'warning',
    },
  ] as const;

  return (
    <section className="ds-grid" aria-label="Ringkasan Inventaris">
      {stats.map((stat) => (
        <div key={stat.id} className="ds-col-3">
          <Card className="mhs-loan-stat-card">
            <div className="mhs-loan-stat-card__header">
              <div
                className={`mhs-loan-stat-card__icon mhs-loan-stat-icon--${stat.tone}`}
                aria-hidden="true"
              >
                <i className={stat.iconClass} />
              </div>
              <span className="mhs-loan-stat-card__title">{stat.title}</span>
            </div>
            <div className="mhs-loan-stat-card__body">
              <strong className="mhs-loan-stat-card__value">
                {stat.count}
              </strong>
              <span className="mhs-loan-stat-card__hint">{stat.subtext}</span>
            </div>
            <div
              className={`mhs-loan-stat-card__corner mhs-loan-stat-corner--${stat.tone}`}
              aria-hidden="true"
            />
          </Card>
        </div>
      ))}
    </section>
  );
}
