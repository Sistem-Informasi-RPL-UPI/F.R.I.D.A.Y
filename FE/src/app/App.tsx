import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useMatch,
} from 'react-router';
import { getDefaultHomeRoute, useAuth } from '../features/auth';
import {
  AdminDashboardPage,
  AdminNotifikasiPage,
  AdminPeminjamanBarangPage,
  AdminPengaturanAkunPage,
  AdminRiwayatLayananPage,
  AdminRoomLoansPage,
  AdminScheduleApprovalsPage,
} from '../features/admin-portal';
import {
  ArsipDashboardPage,
  ArsipNotificationsPage,
  ArsipRecapPage,
  ArsipWorkspaceLayout,
} from '../features/arsip-portal';
import {
  AdminWorkspaceLayout,
  AccountManagementPage,
  CompleteProfilePage,
  ForgotPasswordPage,
  LoginPage,
  ProtectedRoute,
  RegisterPage,
  ResetPasswordPage,
  StudentWorkspaceLayout,
  UnauthorizedPage,
} from '../features/auth';
import { DaftarMataKuliahPage } from '../features/daftar-mata-kuliah';
import { DashboardPage } from '../features/dashboard';
import { DesignSystemPage } from '../features/design-system';
import { KelolaDosenPage } from '../features/dosen';
import { FacilitiesPage } from '../features/facilities';
import { IntegratorPage } from '../features/integrator';
import {
  JadwalMatriksPage,
  PublicPetaJadwalPage,
} from '../features/jadwal-matriks';
import { KetersediaanDosenPage } from '../features/ketersediaan-dosen';
import { LoansPage } from '../features/loans';
import { ActivityLogPage } from '../features/activity-log';
import {
  MahasiswaDashboardPage,
  PengaturanAkunPage,
  RiwayatPeminjamanPage,
} from '../features/mahasiswa';
import { MindMappingPage } from '../features/mind-mapping';
import {
  OrganisasiApprovalProofPage,
  OrganisasiLayout,
  OrganisasiLoansPage,
  OrganisasiRoomSelectionPage,
} from '../features/organisasi';
import {
  ReferensiRuanganPage,
  SettingWaktuPage,
} from '../features/pengaturan-waktu';
import {
  PjAssignmentGate,
  PjHistoryPage,
  PjMySchedulesPage,
  PjRoomSelectionPage,
  PjScheduleChangeFormPage,
} from '../features/pj';
import { SchedulingPage } from '../features/scheduling';
import { JadwalProvider } from '../shared/jadwal';
import { Button, GlobalDownloadDialog, Navbar } from '../shared/ui';

function isOrganizationAccount(role: string | null | undefined): boolean {
  return role === 'organization' || role === 'organisasi';
}

function RoleHomeRoute() {
  const auth = useAuth();
  const route = isOrganizationAccount(auth.data?.role) ? '/organisasi' : '/pj';

  return <Navigate to={route} replace />;
}

function RoleSubRoute({ subpath }: { subpath: string }) {
  const auth = useAuth();
  if (isOrganizationAccount(auth.data?.role)) {
    const target =
      subpath === 'ruangan' ? '/organisasi' : `/organisasi/${subpath}`;
    return <Navigate to={target} replace />;
  }

  return <Navigate to={`/pj/${subpath}`} replace />;
}

function AccountSettingsRedirect({ security = false }: { security?: boolean }) {
  const auth = useAuth();
  const role = auth.data?.role ?? null;
  const homePath = getDefaultHomeRoute(role);
  if (role === null) return <Navigate to={homePath} replace />;

  const portal = isOrganizationAccount(role)
    ? '/organisasi'
    : homePath.startsWith('/arsip/')
      ? '/arsip'
      : homePath.startsWith('/admin/')
        ? '/admin'
        : '/pj';

  return (
    <Navigate
      to={`${portal}/pengaturan-akun${security ? '?tab=keamanan' : ''}`}
      replace
    />
  );
}

function PeminjamanBarangRoute() {
  const auth = useAuth();
  if (isOrganizationAccount(auth.data?.role)) {
    return <Navigate to="/organisasi?jenis=barang" replace />;
  }

  return <Navigate to="/unauthorized" replace />;
}

function RiwayatPeminjamanRoute() {
  const auth = useAuth();
  const route = isOrganizationAccount(auth.data?.role)
    ? '/organisasi/pengajuan?tab=completed'
    : '/pj/riwayat-peminjaman';

  return <Navigate to={route} replace />;
}

export function App() {
  const location = useLocation();
  const matrixRoute = useMatch('/admin/jadwal/matriks');

  // Portal Mahasiswa, Area Admin Jadwal, dan halaman autentikasi memakai layout mandiri tanpa Navbar ganda
  const isAuthRoute =
    location.pathname === '/login' ||
    location.pathname === '/register' ||
    location.pathname === '/peta-jadwal' ||
    location.pathname === '/complete-profile' ||
    location.pathname === '/forgot-password' ||
    location.pathname === '/reset-password' ||
    location.pathname === '/unauthorized';

  const isStandaloneSidebarRoute =
    location.pathname === '/' ||
    location.pathname === '/user' ||
    isAuthRoute ||
    location.pathname.startsWith('/pj') ||
    location.pathname.startsWith('/organisasi') ||
    location.pathname.startsWith('/peminjaman-barang') ||
    location.pathname === '/peminjaman-ruangan' ||
    location.pathname.startsWith('/riwayat-peminjaman') ||
    location.pathname === '/log-aktivitas' ||
    location.pathname === '/pengaturan-akun' ||
    location.pathname === '/ubah-kata-sandi' ||
    location.pathname.startsWith('/arsip') ||
    location.pathname.startsWith('/admin');

  return (
    <JadwalProvider refreshOnEnter={Boolean(matrixRoute)}>
      {!isStandaloneSidebarRoute && (
        <Navbar
          brand={
            <Link
              to="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.625rem',
                color: 'var(--color-ink-inverse)',
                fontFamily: 'var(--font-heading)',
                fontWeight: 700,
                fontSize: '1.2rem',
                letterSpacing: '-0.02em',
                textDecoration: 'none',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '3px 8px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.96)',
                }}
              >
                <img
                  src="/images/upi-cibiru-logo.png"
                  alt="Logo SIPPP UPI Kampus Cibiru"
                  style={{
                    height: '24px',
                    width: 'auto',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </span>
              <span>SIPPP</span>
            </Link>
          }
          actions={
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <Link to="/admin/dosen">
                <Button size="sm" variant="secondary">
                  Area Admin Jadwal
                </Button>
              </Link>
              <Link to="/design-system">
                <Button size="sm" variant="accent">
                  Design System
                </Button>
              </Link>
            </div>
          }
        />
      )}

      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/complete-profile" element={<CompleteProfilePage />} />
          <Route
            path="/pengaturan-akun"
            element={<AccountSettingsRedirect />}
          />
          <Route
            path="/ubah-kata-sandi"
            element={<AccountSettingsRedirect security />}
          />
        </Route>

        <Route
          element={
            <ProtectedRoute
              allowedRoles={[
                'student',
                'organization',
                'pj_mata_kuliah',
                'organisasi',
                'super_admin',
                'sarpras',
                'admin',
              ]}
            />
          }
        >
          <Route index element={<RoleHomeRoute />} />
          <Route path="user" element={<RoleHomeRoute />} />
          <Route path="user/*" element={<RoleHomeRoute />} />
          <Route
            path="peminjaman-barang/*"
            element={<PeminjamanBarangRoute />}
          />
          <Route
            path="riwayat-peminjaman/*"
            element={<RiwayatPeminjamanRoute />}
          />
          <Route
            path="peminjaman-ruangan"
            element={<RoleSubRoute subpath="ruangan" />}
          />
          <Route
            path="log-aktivitas"
            element={<RoleSubRoute subpath="log-aktivitas" />}
          />
        </Route>

        <Route
          element={
            <ProtectedRoute
              allowedRoles={[
                'student',
                'pj_mata_kuliah',
                'super_admin',
                'sarpras',
                'admin',
              ]}
            />
          }
        >
          <Route element={<StudentWorkspaceLayout />}>
            <Route path="pj" element={<MahasiswaDashboardPage />} />
            <Route path="pj/" element={<MahasiswaDashboardPage />} />
            <Route
              path="pj/peminjaman-ruangan"
              element={<Navigate to="/pj/ruangan" replace />}
            />
            <Route
              path="pj/riwayat-peminjaman"
              element={<RiwayatPeminjamanPage />}
            />
            <Route path="pj/log-aktivitas" element={<ActivityLogPage />} />
            <Route path="pj/pengaturan-akun" element={<PengaturanAkunPage />} />
            <Route
              path="pj/ubah-kata-sandi"
              element={
                <Navigate to="/pj/pengaturan-akun?tab=keamanan" replace />
              }
            />
            <Route
              element={
                <ProtectedRoute allowedRoles={['student', 'pj_mata_kuliah']} />
              }
            >
              <Route element={<PjAssignmentGate />}>
                <Route path="pj/jadwal" element={<PjMySchedulesPage />} />
                <Route path="pj/ruangan" element={<PjRoomSelectionPage />} />
                <Route
                  path="pj/ruangan/ajukan"
                  element={<PjScheduleChangeFormPage />}
                />
                <Route path="pj/riwayat" element={<PjHistoryPage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        {/* Portal Organisasi Terpadu */}
        <Route
          element={
            <ProtectedRoute allowedRoles={['organization', 'organisasi']} />
          }
        >
          <Route path="/organisasi" element={<OrganisasiLayout />}>
            <Route index element={<OrganisasiRoomSelectionPage />} />
            <Route
              path="ruangan"
              element={<Navigate to="/organisasi" replace />}
            />
            <Route
              path="peminjaman-ruangan"
              element={<Navigate to="/organisasi" replace />}
            />
            <Route
              path="peminjaman-barang"
              element={<Navigate to="/organisasi?jenis=barang" replace />}
            />
            <Route path="pengajuan" element={<OrganisasiLoansPage />} />
            <Route
              path="pengajuan/:loanId/bukti"
              element={<OrganisasiApprovalProofPage />}
            />
            <Route
              path="riwayat-peminjaman"
              element={
                <Navigate to="/organisasi/pengajuan?tab=completed" replace />
              }
            />
            <Route path="pengaturan-akun" element={<PengaturanAkunPage />} />
            <Route
              path="ubah-kata-sandi"
              element={
                <Navigate
                  to="/organisasi/pengaturan-akun?tab=keamanan"
                  replace
                />
              }
            />
            <Route path="log-aktivitas" element={<ActivityLogPage />} />
          </Route>
        </Route>

        <Route
          element={
            <ProtectedRoute allowedRoles={['arsip', 'super_admin', 'admin']} />
          }
        >
          <Route path="/arsip" element={<ArsipWorkspaceLayout />}>
            <Route index element={<Navigate to="/arsip/dashboard" replace />} />
            <Route
              path="ubah-kata-sandi"
              element={
                <Navigate to="/arsip/pengaturan-akun?tab=keamanan" replace />
              }
            />
            <Route path="dashboard" element={<ArsipDashboardPage />} />
            <Route path="peminjaman-ruangan" element={<AdminRoomLoansPage />} />
            <Route path="rekap-arsip" element={<ArsipRecapPage />} />
            <Route path="notifikasi" element={<ArsipNotificationsPage />} />
            <Route
              path="pengaturan-akun"
              element={<AdminPengaturanAkunPage />}
            />
          </Route>
        </Route>

        <Route
          element={
            <ProtectedRoute
              allowedRoles={['super_admin', 'sarpras', 'admin']}
            />
          }
        >
          <Route
            path="/admin/ubah-kata-sandi"
            element={
              <Navigate to="/admin/pengaturan-akun?tab=keamanan" replace />
            }
          />
          <Route path="/admin" element={<AdminWorkspaceLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route
              path="peminjaman-barang"
              element={<AdminPeminjamanBarangPage />}
            />
            <Route path="peminjaman-ruangan" element={<AdminRoomLoansPage />} />
            <Route
              path="persetujuan-jadwal"
              element={<AdminScheduleApprovalsPage />}
            />
            <Route
              path="riwayat-layanan"
              element={<AdminRiwayatLayananPage />}
            />
            <Route path="notifikasi" element={<AdminNotifikasiPage />} />
            <Route
              path="pengaturan-akun"
              element={<AdminPengaturanAkunPage />}
            />
            <Route
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin']} />
              }
            >
              <Route path="users" element={<AccountManagementPage />} />
              <Route path="dosen" element={<KelolaDosenPage />} />
              <Route
                path="dosen/ketersediaan"
                element={<KetersediaanDosenPage />}
              />
              <Route path="integrator" element={<IntegratorPage />} />
              <Route path="jadwal/matriks" element={<JadwalMatriksPage />} />
              <Route
                path="daftar-mata-kuliah"
                element={<DaftarMataKuliahPage />}
              />
              <Route path="pengaturan/waktu" element={<SettingWaktuPage />} />
              <Route
                path="pengaturan/ruangan"
                element={<ReferensiRuanganPage />}
              />
            </Route>
          </Route>
        </Route>

        <Route
          element={
            <ProtectedRoute
              allowedRoles={[
                'student',
                'organization',
                'sarpras',
                'arsip',
                'super_admin',
              ]}
            />
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/facilities" element={<FacilitiesPage />} />
          <Route path="/loans" element={<LoansPage />} />
          <Route path="/scheduling" element={<SchedulingPage />} />
          <Route path="/mind-mapping" element={<MindMappingPage />} />
        </Route>

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/peta-jadwal" element={<PublicPetaJadwalPage />} />
        <Route
          path="/verify-email"
          element={<Navigate to="/login" replace />}
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route
          path="/design-system"
          element={
            <main>
              <DesignSystemPage />
            </main>
          }
        />
        <Route
          path="*"
          element={
            <main>
              <h1>Page not found</h1>
              <Link to="/">Return home</Link>
            </main>
          }
        />
      </Routes>
      <GlobalDownloadDialog />
    </JadwalProvider>
  );
}
