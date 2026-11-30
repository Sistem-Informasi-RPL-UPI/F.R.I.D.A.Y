import { Link, Outlet, useLocation } from 'react-router';
import { MahasiswaSidebar } from './MahasiswaSidebar';

export function MahasiswaLayout() {
  const location = useLocation();

  // Dynamic header titles based on pathname
  const pageTitles: Record<string, string> = {
    '/': 'Dashboard',
    '/peminjaman-barang': 'Peminjaman Barang',
    '/peminjaman-barang/pj': 'Peminjaman Barang — PJ Mahasiswa',
    '/peminjaman-barang/organisasi': 'Peminjaman Barang — Organisasi Mahasiswa',
    '/peminjaman-ruangan': 'Peminjaman Ruangan',
    '/riwayat-peminjaman': 'Riwayat Peminjaman',
    '/notifikasi': 'Notifikasi & Log Aktivitas',
    '/pengaturan-akun': 'Pengaturan Akun',
  };

  const currentTitle = pageTitles[location.pathname] ?? 'Portal Mahasiswa';
  const isBasketWorkspace = location.pathname === '/peminjaman-barang/pj';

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
          {isBasketWorkspace ? (
            <nav className="mhs-breadcrumb" aria-label="Breadcrumb">
              <span className="mhs-breadcrumb__item">Workspace</span>
              <i
                className="bi bi-chevron-right mhs-breadcrumb__separator"
                aria-hidden="true"
              />
              <span className="mhs-breadcrumb__item">Katalog barang</span>
              <i
                className="bi bi-chevron-right mhs-breadcrumb__separator"
                aria-hidden="true"
              />
              <span className="mhs-breadcrumb__current" aria-current="page">
                Keranjang
              </span>
            </nav>
          ) : (
            <div className="mhs-header__left">
              <span className="mhs-header__subtitle">Sistem Informasi RPL</span>
              <h2 className="mhs-header__title">{currentTitle}</h2>
            </div>
          )}

          <div className="mhs-header__right">
            {/* Shortcut switch to admin for convenience */}
            {!isBasketWorkspace ? (
              <Link to="/admin/dosen" className="mhs-header__admin-link">
                <span className="mhs-header__admin-badge">
                  Area Admin Jadwal
                </span>
              </Link>
            ) : null}

            {/* Notification bell button */}
            <button
              type="button"
              className="mhs-header__icon-btn"
              aria-label="Notifikasi"
              onClick={() => alert('Tidak ada notifikasi baru.')}
            >
              <i className="bi bi-bell" />
              <span className="mhs-header__icon-dot" />
            </button>

            {isBasketWorkspace ? (
              <div
                className="mhs-header__avatar mhs-header__avatar--round"
                aria-label="Profil Alya Rahmadani"
              >
                AR
              </div>
            ) : (
              /* User Profile Pill */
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
                <i className="bi bi-chevron-right mhs-header__chevron" />
              </div>
            )}
          </div>
        </header>

        {/* Page Content Outlet */}
        <main className="mhs-content">
          <Outlet />
        </main>

        {/* Bottom Floating Action Shortcut */}
        {!isBasketWorkspace ? (
          <button
            type="button"
            className="mhs-floating-btn"
            aria-label="Kembali atau Shortcut"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            title="Scroll ke atas"
          >
            <i className="bi bi-box-arrow-in-right" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
