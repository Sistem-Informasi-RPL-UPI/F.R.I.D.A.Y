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
  return (
    <section className="mhs-loan-stats" aria-label="Ringkasan Inventaris">
      <Card className="mhs-loan-stat-card">
        <span className="mhs-loan-stat-card__label">Jenis Barang</span>
        <strong className="mhs-loan-stat-card__value">{itemCount}</strong>
        <span className="mhs-loan-stat-card__hint">{itemNamesHint}</span>
      </Card>
      <Card className="mhs-loan-stat-card">
        <span className="mhs-loan-stat-card__label">Unit Tersedia</span>
        <strong className="mhs-loan-stat-card__value">
          {totalAvailableUnits}
        </strong>
        <span className="mhs-loan-stat-card__hint">Siap dipinjam hari ini</span>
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
        <span className="mhs-loan-stat-card__label">Menunggu Persetujuan</span>
        <strong className="mhs-loan-stat-card__value">
          {pendingLoansCount}
        </strong>
        <span className="mhs-loan-stat-card__hint">
          Verifikasi admin logistik
        </span>
      </Card>
    </section>
  );
}
