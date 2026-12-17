import {
  Archive,
  Bell,
  Building2,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useSidebarIndicator } from '../../../shared/ui/useSidebarIndicator';

export interface ArsipLayoutProps {
  displayName?: string;
  roleLabel?: string;
  avatarUrl?: string | null;
  onLogout?: () => void;
}

interface ArsipSidebarItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  end?: boolean;
}

const ARSIP_SIDEBAR_STORAGE_KEY = 'friday-arsip-sidebar-collapsed';

const ARSIP_SIDEBAR_MENUS: readonly ArsipSidebarItem[] = [
  {
    to: '/arsip/dashboard',
    label: 'Dashboard Arsip',
    Icon: LayoutDashboard,
    end: true,
  },
  {
    to: '/arsip/peminjaman-ruangan',
    label: 'Kelola Peminjaman Ruangan & Arsip',
    Icon: Building2,
  },
  {
    to: '/arsip/rekap-arsip',
    label: 'Rekap & Ekspor Arsip',
    Icon: FileSpreadsheet,
  },
  {
    to: '/arsip/notifikasi',
    label: 'Notifikasi & Log Verifikasi',
    Icon: Bell,
  },
  {
    to: '/arsip/pengaturan-akun',
    label: 'Pengaturan Akun',
    Icon: Settings,
  },
];

const ARSIP_PAGE_TITLES: Record<string, string> = {
  '/arsip/dashboard': 'Dashboard Bagian Arsip',
  '/arsip/peminjaman-ruangan': 'Kelola Peminjaman Ruangan & Arsip',
  '/arsip/rekap-arsip': 'Rekap & Ekspor Arsip Digital',
  '/arsip/notifikasi': 'Notifikasi & Log Verifikasi Arsip',
  '/arsip/pengaturan-akun': 'Pengaturan Akun Bagian Arsip',
};

/**
 * Dedicated workspace layout for Bagian Arsip Digital (`/arsip/*`),
 * matching AdminLayout & MahasiswaLayout sidebar structure and sticky scroll behavior.
 */
export function ArsipLayout({
  displayName = 'Bagian Arsip',
  roleLabel = 'Bagian Arsip',
  avatarUrl = null,
  onLogout,
}: ArsipLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ARSIP_SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [menuPath, setMenuPath] = useState(location.pathname);
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname);
    setMobileMenuOpen(false);
  }

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const { navRef, indicatorRef } = useSidebarIndicator([
    location.pathname,
    collapsed,
    mobileMenuOpen,
  ]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ARSIP_SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const headerTitle =
    ARSIP_PAGE_TITLES[location.pathname] ?? 'Portal Bagian Arsip Digital';

  return (
    <div className="mhs-container ds-admin-layout">
      {mobileMenuOpen && (
        <div
          className="mhs-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        aria-label="Sidebar Navigasi Arsip"
        className={`mhs-sidebar ${collapsed ? 'ds-sidebar--collapsed' : ''} ${
          mobileMenuOpen ? 'mhs-sidebar--mobile-open' : ''
        }`.trim()}
      >
        <div className="mhs-sidebar__top">
          <div className="mhs-sidebar__brand-row">
            <Link
              to="/arsip/dashboard"
              className="mhs-sidebar__brand"
              onClick={() => setMobileMenuOpen(false)}
            >
              <div className="mhs-sidebar__logo-box" aria-hidden="true">
                <Archive size={20} strokeWidth={2} />
              </div>
              <div
                className="mhs-sidebar__brand-text"
                aria-hidden={collapsed || undefined}
              >
                <h1 className="mhs-sidebar__brand-title">FRIDAY</h1>
                <p className="mhs-sidebar__brand-subtitle">
                  Bagian Arsip Digital
                </p>
              </div>
            </Link>

            <button
              type="button"
              className="mhs-sidebar__collapse-btn mhs-sidebar__collapse-btn--desktop"
              aria-label={collapsed ? 'Buka Sidebar' : 'Lipat Sidebar'}
              title={collapsed ? 'Buka Sidebar' : 'Lipat Sidebar'}
              onClick={handleToggleCollapse}
            >
              {collapsed ? (
                <ChevronsRight size={15} strokeWidth={2} aria-hidden="true" />
              ) : (
                <ChevronsLeft size={15} strokeWidth={2} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className="mhs-sidebar__collapse-btn mhs-sidebar__close-btn--mobile"
              aria-label="Tutup Menu Navigasi"
              title="Tutup Menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>

          <nav
            ref={navRef}
            className="mhs-sidebar__nav mhs-sidebar__nav--animated"
          >
            <div
              ref={indicatorRef}
              aria-hidden="true"
              className="mhs-sidebar__active-indicator"
            />
            {ARSIP_SIDEBAR_MENUS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `mhs-sidebar__nav-item ${
                    isActive ? 'mhs-sidebar__nav-item--active' : ''
                  }`
                }
              >
                <span className="mhs-sidebar__nav-icon" aria-hidden="true">
                  <item.Icon size={20} strokeWidth={1.85} />
                </span>
                <span
                  className="mhs-sidebar__nav-label"
                  aria-hidden={collapsed || undefined}
                >
                  {item.label}
                </span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mhs-sidebar__bottom">
          <div className="mhs-sidebar__divider" aria-hidden="true" />

          <button
            type="button"
            className="mhs-sidebar__logout-btn"
            onClick={onLogout ?? (() => navigate('/login'))}
            title="Keluar"
          >
            <LogOut size={20} strokeWidth={1.85} aria-hidden="true" />
            <span
              className="mhs-sidebar__logout-label"
              aria-hidden={collapsed || undefined}
            >
              Keluar
            </span>
          </button>
        </div>
      </aside>

      <div className="mhs-main-area">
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
            <span className="mhs-mobile-brand" aria-hidden="true">
              FRIDAY
            </span>
            <div className="mhs-header__left">
              <span className="mhs-header__subtitle">
                Sistem Informasi RPL{' '}
                <span className="mhs-header__subtitle-dot">•</span>{' '}
                <span className="mhs-header__subtitle-accent">
                  Portal Bagian Arsip
                </span>
              </span>
              <div className="mhs-header__title">{headerTitle}</div>
            </div>
          </div>

          <div className="mhs-header__right">
            <button
              type="button"
              className="mhs-header__icon-btn"
              aria-label="Notifikasi"
              onClick={() => navigate('/arsip/notifikasi')}
            >
              <Bell size={18} strokeWidth={1.9} aria-hidden="true" />
              <span className="mhs-header__icon-dot" />
            </button>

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
              <ChevronDown
                size={16}
                strokeWidth={2}
                className="mhs-header__chevron"
                aria-hidden="true"
              />
            </div>
          </div>
        </header>

        <main className="mhs-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
