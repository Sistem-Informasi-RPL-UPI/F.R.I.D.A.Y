import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Box,
  Building2,
  Calendar,
  CalendarCheck2,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  Clock,
  Cpu,
  Grid3x3,
  History,
  LayoutGrid,
  LogOut,
  Menu,
  Settings,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useJadwalCourses } from '../jadwal';
import { Button } from './Button';
import { useSidebarIndicator } from './useSidebarIndicator';

interface WorkflowStep {
  stepNumber: number;
  to: string;
  label: string;
  shortDesc: string;
  Icon: LucideIcon;
  badgeCount?: number;
}

interface AdminSidebarMenuItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  end?: boolean;
  forceActive?: boolean;
  badge?: string;
  superAdminOnly?: boolean;
  arsipVisible?: boolean;
}

const WIZARD_SCHEDULING_PATHS = [
  '/admin/integrator',
  '/admin/dosen/ketersediaan',
  '/admin/pengaturan/waktu',
  '/admin/pengaturan/ruangan',
  '/admin/jadwal/matriks',
];

export interface AdminLayoutProps {
  displayName?: string;
  roleLabel?: string;
  userRole?: 'super_admin' | 'sarpras' | 'arsip';
  avatarUrl?: string | null;
  onLogout?: () => void;
}

export function AdminLayout({
  displayName = 'Administrator',
  roleLabel = 'Admin Utama',
  userRole = 'super_admin',
  avatarUrl,
  onLogout,
}: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { pendingDosenCourses, parkedCourses, readyCourses } =
    useJadwalCourses();

  const isMatrixPage = location.pathname.startsWith('/admin/jadwal/matriks');
  const isWizardSchedulingRoute = WIZARD_SCHEDULING_PATHS.some((p) =>
    location.pathname.startsWith(p),
  );

  const [userCollapsed, setUserCollapsed] = useState<boolean | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Follow user's explicit collapse choice across all pages; before toggling,
  // auto-collapse on /admin/jadwal/matriks so the 37-room matrix stays wide.
  const collapsed = userCollapsed ?? isMatrixPage;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const { navRef, indicatorRef } = useSidebarIndicator([
    location.pathname,
    collapsed,
    userRole,
    mobileMenuOpen,
  ]);

  function handleToggleCollapse() {
    setUserCollapsed(!collapsed);
  }

  // 4-step scheduling wizard order: 1. Integrator -> 2. Ketersediaan -> 3. Setting Waktu -> 4. Matriks Mind Mapping
  const workflowSteps: WorkflowStep[] = [
    {
      stepNumber: 1,
      to: '/admin/integrator',
      label: 'Integrator & Generator',
      shortDesc: `${readyCourses.length} MK Antrean`,
      Icon: Cpu,
      badgeCount:
        pendingDosenCourses.length > 0 ? pendingDosenCourses.length : undefined,
    },
    {
      stepNumber: 2,
      to: '/admin/dosen/ketersediaan',
      label: 'Ketersediaan Dosen',
      shortDesc: 'Hari & Jam (07:00–18:00)',
      Icon: CalendarCheck2,
    },
    {
      stepNumber: 3,
      to: '/admin/pengaturan/waktu',
      label: 'Setting Waktu',
      shortDesc: 'Durasi SKS & 37 Ruang',
      Icon: Clock,
    },
    {
      stepNumber: 4,
      to: '/admin/jadwal/matriks',
      label: 'Matriks Mind Mapping',
      shortDesc: '48 Ruangan • Drag & Drop',
      Icon: Grid3x3,
      badgeCount: parkedCourses.length > 0 ? parkedCourses.length : undefined,
    },
  ];

  const currentStepIndex = workflowSteps.findIndex((s) =>
    s.to === '/admin/pengaturan/waktu'
      ? location.pathname.startsWith('/admin/pengaturan/')
      : location.pathname === s.to,
  );
  const activeStepIndex = currentStepIndex >= 0 ? currentStepIndex : 0;
  const activeStep = workflowSteps[activeStepIndex] ?? workflowSteps[0]!;
  const prevStep =
    activeStepIndex > 0 ? workflowSteps[activeStepIndex - 1] : null;
  const nextStep =
    activeStepIndex < workflowSteps.length - 1
      ? workflowSteps[activeStepIndex + 1]
      : null;

  const isSettingsRoute = location.pathname.startsWith('/admin/pengaturan/');

  // Dedicated Admin Sidebar menus with Kelola Dosen and Daftar Mata Kuliah separated as standalone menus
  const dashboardLabel =
    userRole === 'arsip'
      ? 'Dashboard Arsip'
      : userRole === 'sarpras'
        ? 'Dashboard Sarpras'
        : 'Dashboard Admin';

  const allAdminSidebarMenus: AdminSidebarMenuItem[] = [
    {
      to: '/admin/dashboard',
      label: dashboardLabel,
      Icon: LayoutGrid,
      end: true,
      arsipVisible: true,
    },
    {
      to: '/admin/integrator',
      label: 'Penjadwalan & Mind Mapping',
      Icon: Calendar,
      forceActive: isWizardSchedulingRoute,
      superAdminOnly: true,
    },
    {
      to: '/admin/dosen',
      label: 'Kelola Dosen',
      Icon: Users,
      end: true,
      superAdminOnly: true,
    },
    {
      to: '/admin/daftar-mata-kuliah',
      label: 'Daftar Mata Kuliah',
      Icon: BookOpen,
      end: true,
      superAdminOnly: true,
    },
    {
      to: '/admin/persetujuan-jadwal',
      label: 'Persetujuan Perubahan Jadwal',
      Icon: ClipboardCheck,
    },
    {
      to: '/admin/peminjaman-barang',
      label: 'Kelola Peminjaman Barang',
      Icon: Box,
    },
    {
      to: '/admin/peminjaman-ruangan',
      label:
        userRole === 'arsip'
          ? 'Verifikasi & Arsip Ormawa'
          : 'Kelola Peminjaman Ruangan & Arsip',
      Icon: Building2,
      arsipVisible: true,
    },
    {
      to: '/admin/riwayat-layanan',
      label: 'Riwayat & Laporan',
      Icon: History,
    },
    {
      to: '/admin/notifikasi',
      label: 'Notifikasi/Log Aktivitas',
      Icon: Bell,
      arsipVisible: true,
    },
    {
      to: '/admin/users',
      label: 'Manajemen Akun',
      Icon: UserCog,
      superAdminOnly: true,
    },
    {
      to: '/admin/pengaturan-akun',
      label: 'Pengaturan Akun',
      Icon: Settings,
      arsipVisible: true,
    },
  ];

  const adminSidebarMenus =
    userRole === 'arsip'
      ? allAdminSidebarMenus.filter((item) => item.arsipVisible)
      : userRole === 'sarpras'
        ? allAdminSidebarMenus.filter((item) => !item.superAdminOnly)
        : allAdminSidebarMenus;

  const dashboardPageTitle =
    userRole === 'arsip'
      ? 'Dashboard Bagian Arsip'
      : userRole === 'sarpras'
        ? 'Dashboard Petugas Sarpras'
        : 'Dashboard Admin Akademik';

  const sidebarSubtitle =
    userRole === 'arsip'
      ? 'Bagian Arsip Digital'
      : userRole === 'sarpras'
        ? 'Sarana & Prasarana'
        : 'Admin Akademik';

  const adminPageTitles: Record<string, string> = {
    '/admin/dashboard': dashboardPageTitle,
    '/admin/dosen': 'Master Data & Kelola Dosen',
    '/admin/daftar-mata-kuliah': 'Rekap Daftar Mata Kuliah',
    '/admin/persetujuan-jadwal': 'Persetujuan Perubahan Jadwal',
    '/admin/peminjaman-barang': 'Kelola Peminjaman Barang',
    '/admin/peminjaman-ruangan':
      userRole === 'arsip'
        ? 'Verifikasi Dokumen Final & Arsip Ormawa'
        : 'Kelola Peminjaman Ruangan & Arsip',
    '/admin/riwayat-layanan': 'Riwayat & Laporan Layanan',
    '/admin/notifikasi': 'Notifikasi & Log Aktivitas',
    '/admin/users': 'Manajemen Akun & Domain Universitas',
    '/admin/pengaturan-akun': 'Pengaturan Akun Admin',
  };

  const headerTitle = isWizardSchedulingRoute
    ? 'Penjadwalan & Mind Mapping Perkuliahan'
    : (adminPageTitles[location.pathname] ?? 'Panel Admin Akademik');

  return (
    <div className="mhs-container ds-admin-layout">
      {mobileMenuOpen && (
        <div
          className="mhs-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar matching FRIDAY Royal Blue Curved Design */}
      <aside
        aria-label="Sidebar Navigasi Admin"
        className={`mhs-sidebar ${collapsed ? 'ds-sidebar--collapsed' : ''} ${
          mobileMenuOpen ? 'mhs-sidebar--mobile-open' : ''
        }`.trim()}
      >
        <div className="mhs-sidebar__top">
          <div className="mhs-sidebar__brand-row">
            <Link
              to="/admin/dashboard"
              className="mhs-sidebar__brand"
              onClick={() => setMobileMenuOpen(false)}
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
              <div
                className="mhs-sidebar__brand-text"
                aria-hidden={collapsed || undefined}
              >
                <h1 className="mhs-sidebar__brand-title">FRIDAY</h1>
                <p className="mhs-sidebar__brand-subtitle">{sidebarSubtitle}</p>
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
            {adminSidebarMenus.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `mhs-sidebar__nav-item ${
                    item.forceActive || isActive
                      ? 'mhs-sidebar__nav-item--active'
                      : ''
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
            onClick={onLogout ?? (() => navigate('/'))}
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

          <div
            className="mhs-sidebar__social-links"
            aria-label="Tautan Media Sosial"
            aria-hidden={collapsed || undefined}
          >
            <a
              href="#facebook"
              onClick={(e) => e.preventDefault()}
              className="mhs-sidebar__social-link"
              tabIndex={collapsed ? -1 : undefined}
            >
              Facebook
            </a>
            <a
              href="#twitter"
              onClick={(e) => e.preventDefault()}
              className="mhs-sidebar__social-link"
              tabIndex={collapsed ? -1 : undefined}
            >
              Twitter
            </a>
            <a
              href="#google"
              onClick={(e) => e.preventDefault()}
              className="mhs-sidebar__social-link"
              tabIndex={collapsed ? -1 : undefined}
            >
              Google
            </a>
          </div>
        </div>
      </aside>

      {/* Main Content Area matching MahasiswaLayout */}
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
                {isWizardSchedulingRoute ? (
                  <>
                    Sistem Informasi RPL{' '}
                    <span className="mhs-header__subtitle-dot">•</span>{' '}
                    <span className="mhs-header__subtitle-accent">
                      Tahap {activeStep.stepNumber} dari {workflowSteps.length}
                    </span>
                  </>
                ) : (
                  <>
                    Sistem Informasi RPL{' '}
                    <span className="mhs-header__subtitle-dot">•</span>{' '}
                    <span className="mhs-header__subtitle-accent">
                      Panel Admin
                    </span>
                  </>
                )}
              </span>
              <div className="mhs-header__title">{headerTitle}</div>
            </div>
          </div>

          <div className="mhs-header__right">
            <button
              type="button"
              className="mhs-header__icon-btn"
              aria-label="Notifikasi"
              onClick={() => navigate('/admin/notifikasi')}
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
          {/* Compact 1-Row 4-Step Wizard Stepper */}
          {isWizardSchedulingRoute && (
            <div className="mhs-wizard-bar mhs-wizard-bar--compact">
              <div className="mhs-wizard-bar__row">
                <div
                  className="mhs-wizard-steps"
                  role="navigation"
                  aria-label="Tahapan Penyusunan Jadwal"
                >
                  {workflowSteps.map((step, idx) => {
                    const isCurrent = idx === activeStepIndex;
                    const isDone = idx < activeStepIndex;
                    return (
                      <Link
                        key={step.to}
                        to={step.to}
                        className={`mhs-wizard-step ${
                          isCurrent
                            ? 'mhs-wizard-step--active'
                            : isDone
                              ? 'mhs-wizard-step--done'
                              : ''
                        }`}
                      >
                        <span className="mhs-wizard-step__num">
                          {step.stepNumber}
                        </span>
                        <span className="mhs-wizard-step__label">
                          {step.label}
                        </span>
                        {step.badgeCount !== undefined && (
                          <span className="mhs-wizard-step__badge">
                            {step.badgeCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>

                <div className="mhs-wizard-actions">
                  {prevStep && (
                    <Button
                      size="sm"
                      variant="outline"
                      shape="pill"
                      onClick={() => navigate(prevStep.to)}
                      title={`Sebelumnya: ${prevStep.label}`}
                    >
                      <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
                      <span className="mhs-wizard-actions__text">
                        Sebelumnya
                      </span>
                    </Button>
                  )}

                  {nextStep && (
                    <Button
                      size="sm"
                      variant="primary"
                      shape="pill"
                      onClick={() => navigate(nextStep.to)}
                      title={`Selanjutnya: ${nextStep.label}`}
                    >
                      <span>Selanjutnya</span>
                      <ArrowRight
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </Button>
                  )}
                </div>
              </div>

              {isSettingsRoute && (
                <div className="mhs-wizard-subnav">
                  <Link to="/admin/pengaturan/waktu">
                    <Button
                      size="sm"
                      shape="pill"
                      variant={
                        location.pathname === '/admin/pengaturan/waktu'
                          ? 'primary'
                          : 'outline'
                      }
                    >
                      <Clock size={14} strokeWidth={2} aria-hidden="true" />{' '}
                      Setting Waktu (07:00–17:00)
                    </Button>
                  </Link>
                  <Link to="/admin/pengaturan/ruangan">
                    <Button
                      size="sm"
                      shape="pill"
                      variant={
                        location.pathname === '/admin/pengaturan/ruangan'
                          ? 'primary'
                          : 'outline'
                      }
                    >
                      <Building2 size={14} strokeWidth={2} aria-hidden="true" />{' '}
                      Referensi 48 Ruangan
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          )}

          <Outlet />

          {isWizardSchedulingRoute && (
            <div className="mhs-wizard-footer">
              <div>
                {prevStep && (
                  <Button
                    variant="outline"
                    onClick={() => navigate(prevStep.to)}
                  >
                    <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />{' '}
                    Kembali ke {prevStep.label}
                  </Button>
                )}
              </div>
              <div>
                {nextStep && (
                  <Button
                    variant="primary"
                    onClick={() => navigate(nextStep.to)}
                  >
                    Lanjut ke Langkah {nextStep.stepNumber}: {nextStep.label}{' '}
                    <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
