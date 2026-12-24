import { useQueryClient } from '@tanstack/react-query';
import { ArrowUp, Bell, FileCheck2 } from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import '../../../shared/campus-map/campusMap.css';
import { shouldUseBackendApi } from '../../../shared/api/client';
import { HeaderProfileMenu, MahasiswaSidebar } from '../../../shared/ui';
import { OnboardingHintButton } from '../../../shared/onboarding';
import {
  AUTH_ME_QUERY_KEY,
  useLogoutDialog,
  useCurrentUser,
  type AuthUser,
} from '../../auth';
import { DEMO_ORGANISASI_USER } from '../api/organisasiApi';
import { resolveOrgProfileIdentity } from '../utils/orgProfileIdentity';
import '../styles/organisasiPortal.css';

function getPageTitle(pathname: string): string {
  if (pathname.includes('/bukti')) {
    return 'Bukti Arsip Digital Peminjaman';
  }
  if (pathname.startsWith('/organisasi/pengajuan')) {
    return 'Status Pengajuan, Dokumen Final & Arsip';
  }
  if (pathname.startsWith('/organisasi/pengaturan-akun')) {
    return 'Pengaturan Profil Organisasi';
  }
  if (pathname.startsWith('/organisasi/log-aktivitas')) {
    return 'Log Aktivitas';
  }
  return 'Kalender & Pengajuan Ormawa';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function LiveOrganisasiLayout({ user }: { user: AuthUser }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { requestLogout, dialog } = useLogoutDialog(!shouldUseBackendApi());

  const currentTitle = getPageTitle(location.pathname);
  const identity = resolveOrgProfileIdentity(user);

  const orgStatusCard = (
    <div className="mhs-help-card">
      <div className="mhs-help-card__icon" aria-hidden="true">
        <FileCheck2 size={16} strokeWidth={2} />
      </div>
      <div className="mhs-help-card__title">Alur Peminjaman Ormawa</div>
      <div className="mhs-help-card__desc">
        Cek kalender, pilih ruangan/barang, urus tanda tangan &amp; cap manual,
        lalu unggah dokumen final untuk diverifikasi Admin.
      </div>
      <button
        type="button"
        className="mhs-help-card__btn"
        onClick={() => navigate('/organisasi/pengajuan')}
      >
        Pantau Pengajuan
      </button>
    </div>
  );

  return (
    <div className="mhs-container">
      {dialog}
      <MahasiswaSidebar
        rolePrefix="organisasi"
        portalSubtitle="Portal Organisasi / Ormawa"
        visibleGroups={['organisasi']}
        statusCard={orgStatusCard}
        onLogout={requestLogout}
      />

      <div className="mhs-main-area">
        <header className="mhs-header">
          <div className="mhs-header__left">
            <span className="mhs-header__subtitle">
              Portal Organisasi / Ormawa • UPI Kampus Cibiru
            </span>
            <h2 className="mhs-header__title">{currentTitle}</h2>
          </div>

          <div className="mhs-header__right">
            <OnboardingHintButton />

            <button
              type="button"
              className="mhs-header__icon-btn"
              aria-label="Lihat Notifikasi Pengajuan"
              onClick={() => navigate('/organisasi/pengajuan')}
            >
              <Bell size={18} strokeWidth={1.9} aria-hidden="true" />
            </button>

            <HeaderProfileMenu
              displayName={identity.organizationName}
              metaLabel={`Ormawa • ${identity.organizationCode} • PIC: ${identity.picName}`}
              avatarUrl={identity.logoUrl}
              avatarInitials={getInitials(identity.organizationName)}
              settingsPath="/organisasi/pengaturan-akun"
              notificationsPath="/organisasi/pengajuan"
              onLogout={requestLogout}
            />
          </div>
        </header>

        <main className="mhs-content" data-tour="main-content">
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

function BackendOrganisasiLayout() {
  const { data } = useCurrentUser(true);
  return <LiveOrganisasiLayout user={data ?? DEMO_ORGANISASI_USER} />;
}

export function OrganisasiLayout({
  overrideUser,
}: {
  overrideUser?: AuthUser;
}) {
  const queryClient = useQueryClient();
  const cachedUser = queryClient.getQueryData<AuthUser | null>(
    AUTH_ME_QUERY_KEY,
  );

  if (overrideUser) {
    return <LiveOrganisasiLayout user={overrideUser} />;
  }

  if (shouldUseBackendApi()) {
    return <BackendOrganisasiLayout />;
  }

  return <LiveOrganisasiLayout user={cachedUser ?? DEMO_ORGANISASI_USER} />;
}
