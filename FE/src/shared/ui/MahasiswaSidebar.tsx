import clsx from 'clsx';
import {
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  HelpCircle,
  History,
  LayoutGrid,
  LogOut,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

export interface MahasiswaSidebarProps {
  onLogout?: () => void;
  rolePrefix?: 'pj' | 'organisasi';
  portalSubtitle?: string;
  visibleGroups?: ReadonlyArray<'pj' | 'organisasi'>;
  statusCard?: ReactNode;
  logoutSlot?: ReactNode;
}

interface SidebarNavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  end?: boolean;
  badge?: string;
}

const ORGANISASI_LINEAR_NAV_ITEMS: readonly SidebarNavItem[] = [
  {
    to: '/organisasi',
    label: 'Ajukan Peminjaman',
    Icon: CalendarDays,
    end: true,
  },
  {
    to: '/organisasi/pengajuan',
    label: 'Status, Dokumen & Arsip',
    Icon: ClipboardList,
  },
  {
    to: '/organisasi/pengaturan-akun',
    label: 'Pengaturan Profil',
    Icon: Settings,
  },
];

export function MahasiswaSidebar({
  onLogout,
  rolePrefix,
  portalSubtitle = 'Rekayasa Perangkat Lunak',
  visibleGroups,
  statusCard,
  logoutSlot,
}: MahasiswaSidebarProps) {
  const resolvedGroups = visibleGroups ?? (rolePrefix ? [rolePrefix] : ['pj']);
  const isOrganisasiOnly =
    rolePrefix === 'organisasi' ||
    (resolvedGroups.length === 1 && resolvedGroups[0] === 'organisasi');
  const basePrefix = rolePrefix ? `/${rolePrefix}` : '';

  const navItems: readonly SidebarNavItem[] = isOrganisasiOnly
    ? ORGANISASI_LINEAR_NAV_ITEMS
    : [
        {
          to: basePrefix || '/',
          label: 'Dashboard',
          Icon: LayoutGrid,
          end: true,
        },
        {
          to: '/pj/jadwal',
          label: 'Jadwal Kelas Saya',
          Icon: CalendarClock,
        },
        {
          to: '/pj/ruangan',
          label: 'Pilih Ruangan & Ajukan',
          Icon: Building2,
        },
        {
          to: '/pj/riwayat',
          label: 'Riwayat Perubahan Jadwal',
          Icon: History,
        },
        {
          to: `${basePrefix}/pengaturan-akun`,
          label: 'Pengaturan Akun',
          Icon: Settings,
        },
      ];

  function renderNavItem({ to, label, Icon, end, badge }: SidebarNavItem) {
    return (
      <NavLink
        key={to}
        to={to}
        end={end}
        className={({ isActive }) =>
          clsx(
            'mhs-sidebar__nav-item',
            isActive && 'mhs-sidebar__nav-item--active',
          )
        }
      >
        <span className="mhs-sidebar__nav-icon" aria-hidden="true">
          <Icon size={18} strokeWidth={1.9} />
        </span>
        <span className="mhs-sidebar__nav-label">{label}</span>
        {badge && <span className="mhs-sidebar__badge">{badge}</span>}
      </NavLink>
    );
  }

  return (
    <aside className="mhs-sidebar" aria-label="Sidebar Navigasi Mahasiswa">
      <div className="mhs-sidebar__top">
        {/* Brand Header */}
        <Link
          to={isOrganisasiOnly ? '/organisasi' : '/'}
          className="mhs-sidebar__brand"
        >
          <div className="mhs-sidebar__logo-box" aria-hidden="true">
            F
          </div>
          <div className="mhs-sidebar__brand-text">
            <h1 className="mhs-sidebar__brand-title">FRIDAY</h1>
            <p className="mhs-sidebar__brand-subtitle">{portalSubtitle}</p>
          </div>
        </Link>

        {/* Menu Section */}
        <div className="mhs-sidebar__menu-label">MENU UTAMA</div>
        <nav className="mhs-sidebar__nav">{navItems.map(renderNavItem)}</nav>
      </div>

      <div className="mhs-sidebar__bottom">
        {statusCard ?? (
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
                alert(
                  'Pusat Bantuan Akademik RPL: hubungi helpdesk@rpl.upi.edu',
                )
              }
            >
              Pusat Bantuan
            </button>
          </div>
        )}

        {logoutSlot ?? (
          <button
            type="button"
            className="mhs-sidebar__logout-btn"
            onClick={onLogout ?? (() => alert('Sesi Anda telah diakhiri.'))}
          >
            <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
            <span>Keluar</span>
          </button>
        )}
      </div>
    </aside>
  );
}
