import clsx from 'clsx';
import {
  Activity,
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  GitMerge,
  HelpCircle,
  History,
  LayoutGrid,
  LogOut,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useSidebarIndicator } from './useSidebarIndicator';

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

interface SidebarDropdownGroup {
  key: 'pj' | 'organisasi';
  prefix: string;
  label: string;
  Icon: LucideIcon;
  items: readonly SidebarNavItem[];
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

const DROPDOWN_GROUPS: readonly SidebarDropdownGroup[] = [
  {
    key: 'pj',
    prefix: '/pj',
    label: 'Perubahan Jadwal (PJ)',
    Icon: CalendarClock,
    items: [
      { to: '/pj/jadwal', label: 'Jadwal Kelas Saya', Icon: CalendarClock },
      { to: '/pj/ruangan', label: 'Pilih Ruangan & Ajukan', Icon: Building2 },
      { to: '/pj/riwayat', label: 'Riwayat Pengajuan', Icon: History },
      { to: '/pj/gabung', label: 'Inbox Gabung Kelas', Icon: GitMerge },
    ],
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
  const location = useLocation();
  const [openOverrides, setOpenOverrides] = useState<Record<string, boolean>>(
    {},
  );
  const resolvedGroups = visibleGroups ?? (rolePrefix ? [rolePrefix] : ['pj']);
  const isOrganisasiOnly =
    rolePrefix === 'organisasi' ||
    (resolvedGroups.length === 1 && resolvedGroups[0] === 'organisasi');

  const { navRef, indicator } = useSidebarIndicator([
    location.pathname,
    openOverrides,
    isOrganisasiOnly,
  ]);
  const shownGroups = isOrganisasiOnly
    ? []
    : DROPDOWN_GROUPS.filter((group) => resolvedGroups.includes(group.key));
  const basePrefix = rolePrefix ? `/${rolePrefix}` : '';

  const topNavItems: readonly SidebarNavItem[] = isOrganisasiOnly
    ? ORGANISASI_LINEAR_NAV_ITEMS
    : [
        {
          to: basePrefix || '/',
          label: 'Dashboard',
          Icon: LayoutGrid,
          end: true,
        },
      ];

  const bottomNavItems: readonly SidebarNavItem[] = isOrganisasiOnly
    ? []
    : [
        {
          to: `${basePrefix}/riwayat-peminjaman`,
          label: 'Riwayat Peminjaman',
          Icon: History,
        },
        {
          to: `${basePrefix}/log-aktivitas`,
          label: 'Log Aktivitas',
          Icon: Activity,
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
        <div className="mhs-sidebar__brand-row">
          <Link
            to={isOrganisasiOnly ? '/organisasi' : '/'}
            className="mhs-sidebar__brand"
          >
            <div className="mhs-sidebar__logo-box" aria-hidden="true">
              <svg
                width="32"
                height="32"
                viewBox="0 0 32 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect
                  x="3"
                  y="3"
                  width="11"
                  height="11"
                  rx="3.2"
                  stroke="currentColor"
                  strokeWidth="2.1"
                />
                <rect
                  x="18"
                  y="3"
                  width="11"
                  height="11"
                  rx="3.2"
                  stroke="currentColor"
                  strokeWidth="2.1"
                />
                <rect
                  x="3"
                  y="18"
                  width="11"
                  height="11"
                  rx="3.2"
                  stroke="currentColor"
                  strokeWidth="2.1"
                />
                <path
                  d="M18 21.2C18 19.4327 19.4327 18 21.2 18H25.8C27.5673 18 29 19.4327 29 21.2V23.5C29 26.5376 26.5376 29 23.5 29H21.2C19.4327 29 18 27.5673 18 25.8V21.2Z"
                  stroke="currentColor"
                  strokeWidth="2.1"
                />
              </svg>
            </div>
            <div className="mhs-sidebar__brand-text">
              <h1 className="mhs-sidebar__brand-title">FRIDAY</h1>
              <p className="mhs-sidebar__brand-subtitle">{portalSubtitle}</p>
            </div>
          </Link>
        </div>

        {/* Menu Section */}
        <nav
          ref={navRef}
          className="mhs-sidebar__nav mhs-sidebar__nav--animated"
        >
          <div
            aria-hidden="true"
            className={clsx(
              'mhs-sidebar__active-indicator',
              indicator.animated && 'mhs-sidebar__active-indicator--animated',
              indicator.visible && 'mhs-sidebar__active-indicator--visible',
            )}
            style={{
              transform: `translate3d(0, ${indicator.top}px, 0)`,
              height: `${indicator.height}px`,
            }}
          />
          {topNavItems.map(renderNavItem)}

          {shownGroups.map((group) => {
            const isRouteInGroup = location.pathname.startsWith(group.prefix);
            const isOpen = openOverrides[group.key] ?? isRouteInGroup;
            const submenuId = `mhs-sidebar-submenu-${group.key}`;

            return (
              <div key={group.key} className="mhs-sidebar__group">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={submenuId}
                  className={clsx(
                    'mhs-sidebar__nav-item mhs-sidebar__group-trigger',
                    isRouteInGroup && 'mhs-sidebar__group-trigger--active',
                  )}
                  onClick={() =>
                    setOpenOverrides((prev) => ({
                      ...prev,
                      [group.key]: !isOpen,
                    }))
                  }
                >
                  <span className="mhs-sidebar__nav-icon" aria-hidden="true">
                    <group.Icon size={18} strokeWidth={1.9} />
                  </span>
                  <span className="mhs-sidebar__nav-label">{group.label}</span>
                  <ChevronDown
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                    className={clsx(
                      'mhs-sidebar__group-chevron',
                      isOpen && 'mhs-sidebar__group-chevron--open',
                    )}
                  />
                </button>

                {isOpen && (
                  <div id={submenuId} className="mhs-sidebar__submenu">
                    {group.items.map((sub) => (
                      <NavLink
                        key={sub.to}
                        to={sub.to}
                        className={({ isActive }) =>
                          clsx(
                            'mhs-sidebar__subitem',
                            isActive && 'mhs-sidebar__subitem--active',
                          )
                        }
                      >
                        <sub.Icon
                          size={15}
                          strokeWidth={1.9}
                          aria-hidden="true"
                        />
                        <span>{sub.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {bottomNavItems.map(renderNavItem)}
        </nav>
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
