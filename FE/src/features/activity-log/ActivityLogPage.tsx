import { Activity } from 'lucide-react';
import { Link } from 'react-router';

export function ActivityLogPage() {
  return (
    <div className="mhs-placeholder-page">
      <div className="mhs-placeholder-page__header">
        <h3 className="mhs-placeholder-page__title">Log Aktivitas</h3>
        <p className="mhs-placeholder-page__desc">
          Riwayat aktivitas akun dan sistem terbaru Anda.
        </p>
      </div>

      <div className="mhs-placeholder-page__card">
        <div className="mhs-placeholder-page__icon" aria-hidden="true">
          <Activity size={26} strokeWidth={1.9} />
        </div>
        <h4>Log Aktivitas Sistem</h4>
        <p>Fitur ini sedang dalam pengembangan.</p>
        <Link to="/" className="mhs-placeholder-page__btn">
          Kembali ke Dashboard
        </Link>
      </div>
    </div>
  );
}
