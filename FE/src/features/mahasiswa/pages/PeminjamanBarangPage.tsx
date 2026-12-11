import { LoanBasketView } from '../components/LoanBasketView';
import type { BorrowerType } from '../data/peminjamanBarang';

export interface PeminjamanBarangPageProps {
  verifiedRole?: BorrowerType;
}

export function PeminjamanBarangPage({
  verifiedRole = 'organisasi_mahasiswa',
}: PeminjamanBarangPageProps) {
  return <LoanBasketView key={verifiedRole} verifiedRole={verifiedRole} />;
}
