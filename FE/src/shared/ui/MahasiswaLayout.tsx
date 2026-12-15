import { Menu } from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { MahasiswaSidebar } from './MahasiswaSidebar';

export interface MahasiswaLayoutProps {
  displayName?: string;
  roleLabel?: string;
  avatarUrl?: string | null;
  onLogout?: () => void;
  rolePrefix?: 'pj' | 'organisasi';
  showAdminSwitch?: boolean;
}

export function MahasiswaLayout({
  displayName = 'Mahasiswa',
  roleLabel = 'Mahasiswa',
  avatarUrl,
  onLogout,
  rolePrefix = 'pj',
  showAdminSwitch = false,
}: MahasiswaLayoutProps) {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dynamic header titles based on pathname
  const pageTitles: Record<string, string> = {
    '/': 'Dashboard',
    '/pj': 'Dashboard',
    '/pj/': 'Dashboard',
    '/organisasi': 'Dashboard',
    '/organisasi/': 'Dashboard',
    '/organisasi/peminjaman-barang': 'Peminjaman Barang Kegiatan',
    '/pj/peminjaman-ruangan': 'Peminjaman Ruangan',
    '/pj/jadwal': 'Jadwal Kelas Saya',
    '/pj/ruangan': 'Pemilihan Ruangan & Jadwal',
    '/pj/ruangan/ajukan': 'Ajukan Perubahan Jadwal Ruangan',
    '/pj/riwayat': 'Riwayat Perubahan Jadwal',
    '/organisasi/peminjaman-ruangan': 'Peminjaman Ruangan',
    '/pj/riwayat-peminjaman': 'Riwayat Peminjaman',
    '/organisasi/riwayat-peminjaman': 'Riwayat Peminjaman',
    '/pj/log-aktivitas': 'Log Aktivitas',
    '/organisasi/log-aktivitas': 'Log Aktivitas',
    '/pj/pengaturan-akun': 'Pengaturan Akun',
    '/organisasi/pengaturan-akun': 'Pengaturan Akun',
    '/peminjaman-barang': 'Peminjaman Barang',
    '/riwayat-peminjaman': 'Riwayat Peminjaman',
    '/log-aktivitas': 'Log Aktivitas',
    '/pengaturan-akun': 'Pengaturan Akun',
  };

  const currentTitle = pageTitles[location.pathname] ?? 'Portal Mahasiswa';
  const isBasketWorkspace = location.pathname.endsWith('/peminjaman-barang');

  return (
    <div
      className={`mhs-container ${
        isBasketWorkspace ? 'mhs-container--workspace' : ''
      }`}
    >
      {mobileMenuOpen && (
        <div
          className="mhs-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <MahasiswaSidebar
        onLogout={onLogout}
        rolePrefix={rolePrefix}
        visibleGroups={[rolePrefix]}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="mhs-main-area">
        {/* Top Header / Navbar */}
        <header className="mhs-header">
          <div className="mhs-header__left-wrap">
            <button
              type="button"
              className="mhs-mobile-menu-btn"
              aria-label="Buka Menu Navigasi"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={20} strokeWidth={2.1} aria-hidden="true" />
            </button>
            <div className="mhs-header__left">
              <span className="mhs-header__subtitle">Sistem Informasi RPL</span>
              <h2 className="mhs-header__title">{currentTitle}</h2>
            </div>
          </div>

          <div className="mhs-header__right">
            {showAdminSwitch ? (
              <Link to="/admin/dashboard" className="mhs-header__admin-link">
                <span className="mhs-header__admin-badge">
                  Area Admin Jadwal
                </span>
              </Link>
            ) : null}

            {/* User Profile Pill */}
            <div className="mhs-header__profile">
              <div className="mhs-header__avatar" aria-hidden="true">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    width={36}
                    height={36}
                    className="mhs-header__avatar-img"
                  />
                ) : (
                  displayName.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="mhs-header__user-info">
                <span className="mhs-header__user-name">{displayName}</span>
                <span className="mhs-header__user-meta">{roleLabel}</span>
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
