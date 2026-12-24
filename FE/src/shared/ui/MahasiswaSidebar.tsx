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
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from './Alert';
import { Button } from './Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './Dialog';
import { useSidebarIndicator } from './useSidebarIndicator';

export interface MahasiswaSidebarProps {
  onLogout?: () => void;
  rolePrefix?: 'pj' | 'organisasi';
  portalSubtitle?: string;
  visibleGroups?: ReadonlyArray<'pj' | 'organisasi'>;
  statusCard?: ReactNode;
  logoutSlot?: ReactNode;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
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
  mobileOpen = false,
  onCloseMobile,
}: MahasiswaSidebarProps) {
  const resolvedGroups = visibleGroups ?? (rolePrefix ? [rolePrefix] : ['pj']);
  const isOrganisasiOnly =
    rolePrefix === 'organisasi' ||
    (resolvedGroups.length === 1 && resolvedGroups[0] === 'organisasi');
  const location = useLocation();
  const { navRef, indicatorRef } = useSidebarIndicator([
    location.pathname,
    isOrganisasiOnly,
  ]);
  const [helpDialogOpen, setHelpDialogOpen] = useState(false);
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
        onClick={onCloseMobile}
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
    <aside
      data-tour="sidebar"
      className={clsx('mhs-sidebar', mobileOpen && 'mhs-sidebar--mobile-open')}
      aria-label="Sidebar Navigasi Mahasiswa"
    >
      <div className="mhs-sidebar__top">
        {/* Brand Header */}
        <div className="mhs-sidebar__brand-row">
          <Link
            to={isOrganisasiOnly ? '/organisasi' : '/'}
            className="mhs-sidebar__brand"
            onClick={onCloseMobile}
          >
            <div className="mhs-sidebar__logo-box" aria-hidden="true">
              <img
                src="/images/LOGO%20SIPPP%20full.png"
                alt=""
                className="mhs-sidebar__logo-img mhs-sidebar__logo-img--full"
              />
              <img
                src="/images/Logo%20S.png"
                alt=""
                className="mhs-sidebar__logo-img mhs-sidebar__logo-img--mini"
              />
            </div>
            <div className="mhs-sidebar__brand-text">
              <h1 className="sr-only">SIPPP</h1>
              <p className="mhs-sidebar__brand-subtitle">{portalSubtitle}</p>
            </div>
          </Link>
          {onCloseMobile && (
            <button
              type="button"
              className="mhs-sidebar__collapse-btn mhs-sidebar__close-btn--mobile"
              aria-label="Tutup Menu Navigasi"
              onClick={onCloseMobile}
            >
              <X size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Menu Section */}
        <nav
          ref={navRef}
          className="mhs-sidebar__nav mhs-sidebar__nav--animated"
        >
          <div
            ref={indicatorRef}
            aria-hidden="true"
            className="mhs-sidebar__active-indicator"
          />
          {navItems.map(renderNavItem)}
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
              onClick={() => setHelpDialogOpen(true)}
            >
              Pusat Bantuan
            </button>
          </div>
        )}

        {logoutSlot ?? (
          <button
            type="button"
            className="mhs-sidebar__logout-btn"
            onClick={
              onLogout ?? (() => toast.info('Sesi Anda telah diakhiri.'))
            }
          >
            <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
            <span>Keluar</span>
          </button>
        )}
      </div>

      <Dialog open={helpDialogOpen} onOpenChange={setHelpDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pusat Bantuan Akademik RPL</DialogTitle>
            <DialogDescription>
              Hubungi tim layanan akademik apabila membutuhkan bantuan terkait
              jadwal atau peminjaman.
            </DialogDescription>
          </DialogHeader>
          <Alert tone="info">
            <HelpCircle aria-hidden="true" />
            <AlertTitle>Kontak Layanan</AlertTitle>
            <AlertDescription>
              Kirim pertanyaan ke email{' '}
              <strong className="font-semibold text-ink-primary">
                helpdesk@rpl.upi.edu
              </strong>
              .
            </AlertDescription>
          </Alert>
          <DialogFooter>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setHelpDialogOpen(false)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
