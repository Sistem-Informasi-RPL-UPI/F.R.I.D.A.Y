import {
  Building2,
  HelpCircle,
  History,
  LayoutGrid,
  LogOut,
  Package,
  Settings,
  Activity,
  type LucideIcon,
} from 'lucide-react';
import { Link, NavLink } from 'react-router';

export interface MahasiswaSidebarProps {
  onLogout?: () => void;
  rolePrefix?: 'pj' | 'organisasi';
}

interface SidebarNavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  end?: boolean;
  badge?: string;
}

const NAV_ITEMS: readonly Omit<SidebarNavItem, 'to'>[] = [
  { label: 'Dashboard', Icon: LayoutGrid, end: true },
  { label: 'Peminjaman Barang', Icon: Package },
  { label: 'Peminjaman Ruangan', Icon: Building2 },
  { label: 'Riwayat Peminjaman', Icon: History },
  { label: 'Log Aktivitas', Icon: Activity },
  { label: 'Pengaturan Akun', Icon: Settings },
];

export function MahasiswaSidebar({
  onLogout,
  rolePrefix = 'pj',
}: MahasiswaSidebarProps) {
  const routeByLabel: Record<string, string> = {
    Dashboard: `/${rolePrefix}`,
    'Peminjaman Barang': `/${rolePrefix}/peminjaman-barang`,
    'Peminjaman Ruangan': `/${rolePrefix}/peminjaman-ruangan`,
    'Riwayat Peminjaman': `/${rolePrefix}/riwayat-peminjaman`,
    'Log Aktivitas': `/${rolePrefix}/log-aktivitas`,
    'Pengaturan Akun': `/${rolePrefix}/pengaturan-akun`,
  };

  return (
    <aside className="mhs-sidebar" aria-label="Sidebar Navigasi Mahasiswa">
      <div className="mhs-sidebar__top">
        {/* Brand Header */}
        <Link to="/" className="mhs-sidebar__brand">
          <div className="mhs-sidebar__logo-box" aria-hidden="true">
            F
          </div>
          <div className="mhs-sidebar__brand-text">
            <h1 className="mhs-sidebar__brand-title">FRIDAY</h1>
            <p className="mhs-sidebar__brand-subtitle">
              Rekayasa Perangkat Lunak
            </p>
          </div>
        </Link>

        {/* Menu Section */}
        <div className="mhs-sidebar__menu-label">MENU UTAMA</div>
        <nav className="mhs-sidebar__nav">
          {NAV_ITEMS.map(({ label, Icon, end, badge }) => (
            <NavLink
              key={label}
              to={routeByLabel[label] ?? '/pj'}
              end={end}
              className={({ isActive }) =>
                `mhs-sidebar__nav-item ${isActive ? 'mhs-sidebar__nav-item--active' : ''}`
              }
            >
              <span className="mhs-sidebar__nav-icon" aria-hidden="true">
                <Icon size={18} strokeWidth={1.9} />
              </span>
              <span className="mhs-sidebar__nav-label">{label}</span>
              {badge && <span className="mhs-sidebar__badge">{badge}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="mhs-sidebar__bottom">
        {/* Help Card */}
        <div className="mhs-help-card">
          <div className="mhs-help-card__icon" aria-hidden="true">
            <HelpCircle size={16} strokeWidth={2} />
          </div>
          <div className="mhs-help-card__title">Butuh bantuan?</div>
          <div className="mhs-help-card__desc">
            Hubungi pusat layanan akademik.
          </div>
          <button
            type="button"
            className="mhs-help-card__btn"
            onClick={() =>
              alert('Pusat Bantuan Akademik RPL: hubungi helpdesk@rpl.upi.edu')
            }
          >
            Pusat Bantuan
          </button>
        </div>

        {/* Logout Button */}
        <button
          type="button"
          className="mhs-sidebar__logout-btn"
          onClick={onLogout ?? (() => alert('Sesi Anda telah diakhiri.'))}
        >
          <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </aside>
  );
}
