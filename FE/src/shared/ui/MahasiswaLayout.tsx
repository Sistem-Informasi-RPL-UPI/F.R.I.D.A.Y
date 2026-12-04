import { Link, Outlet, useLocation } from 'react-router';
import { MahasiswaSidebar } from './MahasiswaSidebar';

export function MahasiswaLayout() {
  const location = useLocation();

  // Dynamic header titles based on pathname
  const pageTitles: Record<string, string> = {
    '/': 'Dashboard',
    '/peminjaman-barang': 'Peminjaman Barang',
    '/peminjaman-barang/pj': 'Peminjaman Barang Kuliah',
    '/peminjaman-barang/organisasi': 'Peminjaman Barang Kegiatan',
    '/peminjaman-ruangan': 'Peminjaman Ruangan',
    '/riwayat-peminjaman': 'Riwayat Peminjaman',
    '/log-aktivitas': 'Log Aktivitas',
    '/pengaturan-akun': 'Pengaturan Akun',
  };

  const currentTitle = pageTitles[location.pathname] ?? 'Portal Mahasiswa';
  const isBasketWorkspace = location.pathname.startsWith('/peminjaman-barang');

  return (
    <div
      className={`mhs-container ${
        isBasketWorkspace ? 'mhs-container--workspace' : ''
      }`}
    >
      <MahasiswaSidebar />

      <div className="mhs-main-area">
        {/* Top Header / Navbar */}
        <header className="mhs-header">
          <div className="mhs-header__left">
            <span className="mhs-header__subtitle">Sistem Informasi RPL</span>
            <h2 className="mhs-header__title">{currentTitle}</h2>
          </div>

          <div className="mhs-header__right">
            {/* Shortcut switch to admin for convenience */}
            <Link to="/admin/dosen" className="mhs-header__admin-link">
              <span className="mhs-header__admin-badge">Area Admin Jadwal</span>
            </Link>

            {/* User Profile Pill */}
            <div className="mhs-header__profile">
              <div className="mhs-header__avatar" aria-hidden="true">
                AR
              </div>
              <div className="mhs-header__user-info">
                <span className="mhs-header__user-name">Alya Rahmadani</span>
                <span className="mhs-header__user-meta">
                  Mahasiswa - 2201024
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content Outlet */}
        <main className="mhs-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
