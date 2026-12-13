import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUp, Bell, LogOut } from 'lucide-react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { shouldUseBackendApi } from '../../../shared/api/client';
import { MahasiswaSidebar } from '../../../shared/ui';
import {
  AUTH_ME_QUERY_KEY,
  logout,
  useCurrentUser,
  type AuthUser,
} from '../../auth';
import { DEMO_PJ_USER } from '../api/pjApi';
import { PjClaimForm } from './PjClaimForm';
import '../styles/pjPortal.css';

const PAGE_TITLES: Record<string, string> = {
  '/pj/jadwal': 'Jadwal Kelas Saya',
  '/pj/ruangan': 'Pemilihan Ruangan & Jadwal',
  '/pj/ruangan/ajukan': 'Ajukan Perubahan Jadwal Ruangan',
  '/pj/riwayat': 'Riwayat & Status Pengajuan',
  '/pj/gabung': 'Inbox Persetujuan Gabung Kelas',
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
  const needsToken =
    shouldUseBackendApi() &&
    (user.role === 'student' || user.role === 'pj_mata_kuliah') &&
    !user.active_pj_assignment;

  return (
    <div className="mhs-container">
      <MahasiswaSidebar
        portalSubtitle="Portal PJ Mata Kuliah"
        visibleGroups={['pj']}
        logoutSlot={<LiveLogoutButton />}
      />

      <div className="mhs-main-area">
        <header className="mhs-header">
          <div className="mhs-header__left">
            <span className="mhs-header__subtitle">
              <span className="mhs-header__eyebrow-dot" aria-hidden="true" />
              Portal PJ • {user.study_program?.name ?? 'UPI Kampus Cibiru'}
            </span>
            <h2 className="mhs-header__title">{currentTitle}</h2>
          </div>

          <div className="mhs-header__right">
            <Link
              to="/"
              className="mhs-header__admin-link"
              aria-label="Kembali ke Beranda"
            >
              <span className="mhs-header__admin-badge">
                <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
                <span>Beranda</span>
              </span>
            </Link>

            <button
              type="button"
              className="mhs-header__icon-btn"
              aria-label="Inbox Gabung Kelas"
              title="Inbox Gabung Kelas"
              onClick={() => navigate('/pj/gabung')}
            >
              <Bell size={18} strokeWidth={1.9} aria-hidden="true" />
            </button>

            <span className="mhs-header__divider" aria-hidden="true" />

            <div className="mhs-header__profile">
              <div className="mhs-header__avatar" aria-hidden="true">
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.name}
                    width={36}
                    height={36}
                    className="mhs-header__avatar-img"
                  />
                ) : (
                  getInitials(user.name)
                )}
              </div>
              <div className="mhs-header__user-info">
                <span className="mhs-header__user-name">{user.name}</span>
                <span className="mhs-header__user-meta">
                  {user.active_pj_assignment
                    ? `PJ ${user.active_pj_assignment.class_name ?? user.study_program?.code ?? 'MK'} • ${user.nim_nip ?? '-'}`
                    : `Mahasiswa • ${user.nim_nip ?? '-'}`}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="mhs-content">
          {needsToken ? <PjClaimForm /> : <Outlet />}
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
