import { LoanBasketView } from '../components/LoanBasketView';
import type { BorrowerType } from '../data/peminjamanBarang';

export interface PeminjamanBarangPageProps {
  verifiedRole?: BorrowerType;
}

export function PeminjamanBarangPage({
  verifiedRole = 'pj_mahasiswa',
}: PeminjamanBarangPageProps) {
  return <LoanBasketView key={verifiedRole} verifiedRole={verifiedRole} />;
}
