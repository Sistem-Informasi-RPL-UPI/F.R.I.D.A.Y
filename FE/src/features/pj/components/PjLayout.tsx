import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowUp,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  GitMerge,
  History,
  LogOut,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import {
  AUTH_ME_QUERY_KEY,
  logout,
  useCurrentUser,
  type AuthUser,
} from '../../auth';
import { DEMO_PJ_USER } from '../api/pjApi';
import '../styles/pjPortal.css';

interface PjNavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
}

const PJ_NAV_ITEMS: readonly PjNavItem[] = [
  { to: '/pj/jadwal', label: 'Jadwal Kelas Saya', Icon: CalendarClock },
  { to: '/pj/ruangan', label: 'Pilih Ruangan & Ajukan', Icon: Building2 },
  { to: '/pj/riwayat', label: 'Riwayat Pengajuan', Icon: History },
  { to: '/pj/gabung', label: 'Inbox Gabung Kelas', Icon: GitMerge },
  { to: '/pj/klaim', label: 'Klaim & Status PJ', Icon: ShieldCheck },
];

const PAGE_TITLES: Record<string, string> = {
  '/pj/jadwal': 'Jadwal Kelas Saya',
  '/pj/ruangan': 'Pemilihan Ruangan & Jadwal',
  '/pj/riwayat': 'Riwayat & Status Pengajuan',
  '/pj/gabung': 'Inbox Persetujuan Gabung Kelas',
  '/pj/klaim': 'Klaim & Status Penugasan PJ',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PJ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function LivePjLayout({ user }: { user: AuthUser }) {
  const location = useLocation();
  const navigate = useNavigate();

  const currentTitle =
    PAGE_TITLES[location.pathname] ?? 'Portal PJ Mata Kuliah';
  const assignment = user.active_pj_assignment;

  return (
    <div className="mhs-container">
      <aside
        className="mhs-sidebar"
        aria-label="Sidebar Navigasi PJ Mata Kuliah"
      >
        <div className="mhs-sidebar__top">
          <Link to="/pj/jadwal" className="mhs-sidebar__brand">
            <div className="mhs-sidebar__logo-box" aria-hidden="true">
              F
            </div>
            <div className="mhs-sidebar__brand-text">
              <h1 className="mhs-sidebar__brand-title">FRIDAY</h1>
              <p className="mhs-sidebar__brand-subtitle">
                Portal PJ Mata Kuliah
              </p>
            </div>
          </Link>

          <div className="mhs-sidebar__menu-label">MENU PJ MATA KULIAH</div>
          <nav className="mhs-sidebar__nav">
            {PJ_NAV_ITEMS.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `mhs-sidebar__nav-item ${isActive ? 'mhs-sidebar__nav-item--active' : ''}`
                }
              >
                <span className="mhs-sidebar__nav-icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={1.9} />
                </span>
                <span className="mhs-sidebar__nav-label">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mhs-sidebar__bottom">
          <div className="mhs-help-card">
            <div className="mhs-help-card__icon" aria-hidden="true">
              <CheckCircle2 size={16} strokeWidth={2} />
            </div>
            <div className="mhs-help-card__title">
              {assignment?.status === 'approved'
                ? 'PJ Terverifikasi'
                : assignment?.status === 'pending'
                  ? 'Menunggu ACC Admin'
                  : 'Belum Klaim Kelas'}
            </div>
            <div className="mhs-help-card__desc">
              {assignment?.course_code
                ? `${assignment.course_code} • Kelas ${assignment.class_name ?? '-'}`
                : 'Ajukan klaim mata kuliah & kelas Anda.'}
            </div>
            <button
              type="button"
              className="mhs-help-card__btn"
              onClick={() => navigate('/pj/klaim')}
            >
              Lihat Status PJ
            </button>
          </div>

          <LiveLogoutButton />
        </div>
      </aside>

      <div className="mhs-main-area">
        <header className="mhs-header">
          <div className="mhs-header__left">
            <span className="mhs-header__subtitle">
              {user.study_program?.name ?? 'UPI Kampus Cibiru'} • Jalur PJ Mata
              Kuliah
            </span>
            <h2 className="mhs-header__title">{currentTitle}</h2>
          </div>

          <div className="mhs-header__right">
            <button
              type="button"
              className="mhs-header__icon-btn"
              aria-label="Inbox Gabung Kelas"
              onClick={() => navigate('/pj/gabung')}
            >
              <Bell size={18} strokeWidth={1.9} aria-hidden="true" />
            </button>

            <div className="mhs-header__profile">
              <div className="mhs-header__avatar" aria-hidden="true">
                {getInitials(user.name)}
              </div>
              <div className="mhs-header__user-info">
                <span className="mhs-header__user-name">{user.name}</span>
                <span className="mhs-header__user-meta">
                  PJ {user.study_program?.code ?? 'MK'} • {user.nim_nip ?? '-'}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="mhs-content">
          <Outlet />
        </main>

        <button
          type="button"
          className="mhs-floating-btn"
          aria-label="Kembali ke atas"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="Scroll ke atas"
        >
          <ArrowUp size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function LiveLogoutButton() {
  const navigate = useNavigate();
  if (!import.meta.env.VITE_API_ORIGIN) {
    return (
      <button
        type="button"
        className="mhs-sidebar__logout-btn"
        onClick={() => {
          toast.success('Sesi demo PJ berakhir.');
          navigate('/login');
        }}
      >
        <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
        <span>Keluar</span>
      </button>
    );
  }
  return <BackendLogoutButton />;
}

function BackendLogoutButton() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function handleLogout() {
    try {
      await logout();
      queryClient.removeQueries({ queryKey: AUTH_ME_QUERY_KEY });
      queryClient.clear();
      toast.success('Berhasil keluar dari akun.');
      navigate('/login');
    } catch {
      toast.error('Gagal menghubungi server saat keluar.');
    }
  }

  return (
    <button
      type="button"
      className="mhs-sidebar__logout-btn"
      onClick={() => void handleLogout()}
    >
      <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
      <span>Keluar</span>
    </button>
  );
}

function BackendPjLayout() {
  const { data } = useCurrentUser(true);
  return <LivePjLayout user={data ?? DEMO_PJ_USER} />;
}

export function PjLayout({ overrideUser }: { overrideUser?: AuthUser }) {
  if (overrideUser) {
    return <LivePjLayout user={overrideUser} />;
  }

  if (import.meta.env.VITE_API_ORIGIN) {
    return <BackendPjLayout />;
  }

  return <LivePjLayout user={DEMO_PJ_USER} />;
}
