import { Clock, LogIn, RefreshCw } from 'lucide-react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '../../../shared/ui';

export function PublicScheduleTopbar({
  lastUpdated,
  loading,
  fetchPublicSchedule,
}: {
  lastUpdated: string | null;
  loading: boolean;
  fetchPublicSchedule: () => Promise<void>;
}) {
  return (
    <header className="pub-peta-topbar">
      <div className="pub-peta-topbar__inner">
        <div className="pub-peta-topbar__brand">
          <Link
            to="/peta-jadwal"
            className="pub-peta-topbar__logo-link"
            aria-label="Peta Jadwal UPI Kampus Cibiru"
          >
            <img
              src="/images/upi-cibiru-logo.png"
              alt="Universitas Pendidikan Indonesia Kampus Cibiru"
              className="pub-peta-topbar__logo"
            />
          </Link>
          <span className="pub-peta-topbar__divider" aria-hidden="true" />
          <div className="pub-peta-topbar__identity">
            <span className="pub-peta-topbar__eyebrow">
              <span className="pub-peta-topbar__dot" aria-hidden="true" />
              SIPPP • Sistem Informasi Pemetaan Perpindahan dan Peminjaman
            </span>
            <span className="pub-peta-topbar__title">
              Peta Jadwal &amp; Ruangan Publik
            </span>
          </div>
        </div>

        <div className="pub-peta-topbar__actions">
          {lastUpdated ? (
            <span className="pub-peta-topbar__sync">
              <Clock size={13} strokeWidth={2} aria-hidden="true" />
              <span>Diperbarui {lastUpdated} WIB</span>
            </span>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            shape="pill"
            disabled={loading}
            onClick={() => void fetchPublicSchedule()}
          >
            <RefreshCw
              size={14}
              strokeWidth={2}
              className={loading ? 'animate-spin' : undefined}
              aria-hidden="true"
            />
            <span>{loading ? 'Memuat...' : 'Muat Ulang'}</span>
          </Button>
          <Link
            to="/login"
            className={`ds-btn--primary ds-btn--sm ${buttonVariants({
              variant: 'primary',
              size: 'sm',
              shape: 'pill',
            })}`}
          >
            <LogIn size={14} strokeWidth={2} aria-hidden="true" />
            <span>Masuk Portal</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
