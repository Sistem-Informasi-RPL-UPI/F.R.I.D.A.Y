import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpenText,
  Building2,
  CalendarCheck2,
  CalendarRange,
  ClipboardCheck,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Cpu,
  GraduationCap,
  Grid3x3,
  HelpCircle,
  History,
  IdCard,
  KeyRound,
  LayoutGrid,
  LogOut,
  Package,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useJadwalStore } from '../jadwal';
import { Button } from './Button';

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
  const { pendingDosenCourses, parkedCourses, dosenList, readyCourses } =
    useJadwalStore();

  const isMatrixPage = location.pathname.startsWith('/admin/jadwal/matriks');
  const isWizardSchedulingRoute = WIZARD_SCHEDULING_PATHS.some((p) =>
    location.pathname.startsWith(p),
  );

  const [collapseOverrides, setCollapseOverrides] = useState<
    Record<string, boolean>
  >({});

  // Auto-collapse sidebar on /admin/jadwal/matriks so the 37-room matrix stays wide
  const collapsed = collapseOverrides[location.pathname] ?? isMatrixPage;

  function handleToggleCollapse() {
    setCollapseOverrides((prev) => ({
      ...prev,
      [location.pathname]: !collapsed,
    }));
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
      shortDesc: '37 Ruangan • Drag & Drop',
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
      Icon: CalendarRange,
      forceActive: isWizardSchedulingRoute,
      badge:
        parkedCourses.length > 0 ? String(parkedCourses.length) : undefined,
      superAdminOnly: true,
    },
    {
      to: '/admin/dosen',
      label: 'Kelola Dosen',
      Icon: IdCard,
      end: true,
      badge: dosenList.length > 0 ? String(dosenList.length) : undefined,
      superAdminOnly: true,
    },
    {
      to: '/admin/daftar-mata-kuliah',
      label: 'Daftar Mata Kuliah',
      Icon: BookOpenText,
      end: true,
      badge: readyCourses.length > 0 ? String(readyCourses.length) : undefined,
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
      Icon: Package,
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
      Icon: Users,
      superAdminOnly: true,
    },
    {
      to: '/admin/pengaturan-akun',
      label: 'Pengaturan akun',
      Icon: Settings,
      arsipVisible: true,
    },
    {
      to: '/admin/ubah-kata-sandi',
      label: 'Ubah Kata Sandi',
      Icon: KeyRound,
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
        : 'Admin Akademik RPL';

  const adminPageTitles: Record<string, string> = {
    '/admin/dashboard': dashboardPageTitle,
    '/admin/dosen': 'Master Data & Kelola Dosen',
    '/admin/daftar-mata-kuliah': 'Rekap Daftar Mata Kuliah',
    '/admin/persetujuan-jadwal': 'Persetujuan Perubahan Jadwal & Gabung Kelas',
    '/admin/peminjaman-barang': 'Kelola Peminjaman Barang',
    '/admin/peminjaman-ruangan':
      userRole === 'arsip'
        ? 'Verifikasi Dokumen Final & Arsip Ormawa'
        : 'Kelola Peminjaman Ruangan & Arsip',
    '/admin/riwayat-layanan': 'Riwayat & Laporan Layanan',
    '/admin/notifikasi': 'Notifikasi & Log Aktivitas',
    '/admin/users': 'Manajemen Akun & Domain Universitas',
    '/admin/pengaturan-akun': 'Pengaturan Akun Admin',
    '/admin/ubah-kata-sandi': 'Ubah Kata Sandi',
  };

  const headerTitle = isWizardSchedulingRoute
    ? 'Penjadwalan & Mind Mapping Perkuliahan'
    : (adminPageTitles[location.pathname] ?? 'Panel Admin Akademik');

  return (
    <div className="mhs-container ds-admin-layout">
      {/* Left Sidebar matching MahasiswaSidebar visual style */}
      <aside
        aria-label="Sidebar Navigasi Admin"
        className={`mhs-sidebar ${collapsed ? 'ds-sidebar--collapsed' : ''}`.trim()}
      >
        <div className="mhs-sidebar__top">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '26px',
              gap: '8px',
            }}
          >
            <Link
              to="/admin/dashboard"
              className="mhs-sidebar__brand"
              style={{ marginBottom: 0 }}
            >
              <div className="mhs-sidebar__logo-box" aria-hidden="true">
                R
              </div>
              {!collapsed && (
                <div className="mhs-sidebar__brand-text">
                  <h1 className="mhs-sidebar__brand-title">FRIDAY</h1>
                  <p className="mhs-sidebar__brand-subtitle">
                    {sidebarSubtitle}
                  </p>
                </div>
              )}
            </Link>

            <button
              type="button"
              className="mhs-header__icon-btn"
              style={{ width: '34px', height: '34px', flexShrink: 0 }}
              aria-label={collapsed ? 'Buka Sidebar' : 'Lipat Sidebar'}
              title={collapsed ? 'Buka Sidebar' : 'Lipat Sidebar'}
              onClick={handleToggleCollapse}
            >
              {collapsed ? (
                <ChevronsRight size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <ChevronsLeft size={16} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          </div>

          {!collapsed && (
            <div className="mhs-sidebar__menu-label">MENU UTAMA ADMIN</div>
          )}
          <nav className="mhs-sidebar__nav">
            {adminSidebarMenus.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                className={({ isActive }) =>
                  `mhs-sidebar__nav-item ${
                    item.forceActive || isActive
                      ? 'mhs-sidebar__nav-item--active'
                      : ''
                  }`
                }
              >
                <span className="mhs-sidebar__nav-icon" aria-hidden="true">
                  <item.Icon size={18} strokeWidth={1.9} />
                </span>
                {!collapsed && (
                  <>
                    <span className="mhs-sidebar__nav-label">{item.label}</span>
                    {item.badge && (
                      <span className="mhs-sidebar__badge">{item.badge}</span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {!collapsed && (
          <div className="mhs-sidebar__bottom">
            <div className="mhs-help-card">
              <div className="mhs-help-card__icon" aria-hidden="true">
                <HelpCircle size={16} strokeWidth={2} />
              </div>
              <div className="mhs-help-card__title">Butuh bantuan?</div>
              <div className="mhs-help-card__desc">
                Hubungi pusat layanan akademik RPL.
              </div>
              <button
                type="button"
                className="mhs-help-card__btn"
                onClick={() =>
                  navigate(
                    userRole === 'sarpras' || userRole === 'arsip'
                      ? '/admin/peminjaman-ruangan'
                      : '/admin/pengaturan/ruangan',
                  )
                }
              >
                {userRole === 'arsip'
                  ? 'Verifikasi & Arsip Ormawa'
                  : userRole === 'sarpras'
                    ? 'Kelola Peminjaman Ruangan'
                    : 'Referensi 37 Ruangan'}
              </button>
            </div>

            <button
              type="button"
              className="mhs-sidebar__logout-btn"
              onClick={onLogout ?? (() => navigate('/'))}
            >
              <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area matching MahasiswaLayout */}
      <div className="mhs-main-area">
        <header className="mhs-header">
          <div className="mhs-header__left">
            <span className="mhs-header__subtitle">
              {isWizardSchedulingRoute
                ? `Sistem Informasi RPL • Tahap ${activeStep.stepNumber} dari ${workflowSteps.length}`
                : 'Sistem Informasi RPL • Panel Admin'}
            </span>
            <div className="mhs-header__title">{headerTitle}</div>
          </div>

          <div className="mhs-header__right">
            {userRole !== 'arsip' ? (
              <Link to="/pj" className="mhs-header__admin-link">
                <span className="mhs-header__admin-badge">
                  <GraduationCap size={15} strokeWidth={2} aria-hidden="true" />{' '}
                  Lihat Portal Mahasiswa
                </span>
              </Link>
            ) : null}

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
              <ChevronRight
                size={16}
                strokeWidth={2}
                className="mhs-header__chevron"
                aria-hidden="true"
              />
            </div>
          </div>
        </header>

        <main className="mhs-content">
          {/* 4-Step Wizard Bar appears specifically on the Penjadwalan & Mind Mapping workflow */}
          {isWizardSchedulingRoute && (
            <div className="mhs-wizard-bar">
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
                        <step.Icon
                          size={16}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mhs-wizard-step__info">
                        <span className="mhs-wizard-step__label">
                          {step.stepNumber}. {step.label}
                        </span>
                        <span className="mhs-wizard-step__desc">
                          {step.shortDesc}
                        </span>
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
                {prevStep ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(prevStep.to)}
                  >
                    <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />{' '}
                    Sebelumnya: {prevStep.label}
                  </Button>
                ) : (
                  <span />
                )}

                {nextStep && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => navigate(nextStep.to)}
                  >
                    Selanjutnya: {nextStep.label}{' '}
                    <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                  </Button>
                )}
              </div>

              {isSettingsRoute && (
                <div
                  style={{
                    display: 'flex',
                    gap: '0.5rem',
                    marginTop: '0.75rem',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid var(--color-border)',
                  }}
                >
                  <Link to="/admin/pengaturan/waktu">
                    <Button
                      size="sm"
                      variant={
                        location.pathname === '/admin/pengaturan/waktu'
                          ? 'primary'
                          : 'outline'
                      }
                    >
                      <Clock size={15} strokeWidth={2} aria-hidden="true" />{' '}
                      Setting Waktu (07:00–17:00)
                    </Button>
                  </Link>
                  <Link to="/admin/pengaturan/ruangan">
                    <Button
                      size="sm"
                      variant={
                        location.pathname === '/admin/pengaturan/ruangan'
                          ? 'primary'
                          : 'outline'
                      }
                    >
                      <Building2 size={15} strokeWidth={2} aria-hidden="true" />{' '}
                      Referensi 37 Ruangan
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
