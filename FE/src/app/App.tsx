import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { useAuth } from '../features/auth';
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
  AdminWorkspaceLayout,
  AccountManagementPage,
  ChangePasswordPage,
  CompleteProfilePage,
  ForgotPasswordPage,
  LoginPage,
  ProtectedRoute,
  RegisterPage,
  ResetPasswordPage,
  RoleGuard,
  StudentWorkspaceLayout,
  UnauthorizedPage,
} from '../features/auth';
import { DaftarMataKuliahPage } from '../features/daftar-mata-kuliah';
import { DashboardPage } from '../features/dashboard';
import { DesignSystemPage } from '../features/design-system';
import { KelolaDosenPage } from '../features/dosen';
import { FacilitiesPage } from '../features/facilities';
import { IntegratorPage } from '../features/integrator';
import { JadwalMatriksPage } from '../features/jadwal-matriks';
import { KetersediaanDosenPage } from '../features/ketersediaan-dosen';
import { LoansPage } from '../features/loans';
import { ActivityLogPage } from '../features/activity-log';
import {
  MahasiswaDashboardPage,
  PeminjamanBarangPage,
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
  PjHistoryPage,
  PjLayout,
  PjMergeInboxPage,
  PjMySchedulesPage,
  PjRoomSelectionPage,
  PjScheduleChangeFormPage,
} from '../features/pj';
import { SchedulingPage } from '../features/scheduling';
import { JadwalProvider } from '../shared/jadwal';
import { Button, Navbar } from '../shared/ui';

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
  const prefix = isOrganizationAccount(auth.data?.role) ? '/organisasi' : '/pj';

  return <Navigate to={`${prefix}/${subpath}`} replace />;
}

function PeminjamanBarangRoute() {
  const auth = useAuth();
  if (isOrganizationAccount(auth.data?.role)) {
    return <Navigate to="/organisasi/peminjaman-barang" replace />;
  }

  return <Navigate to="/unauthorized" replace />;
}

function RiwayatPeminjamanRoute() {
  const auth = useAuth();
  const route =
    auth.data?.role === 'organization'
      ? '/organisasi/riwayat-peminjaman'
      : '/pj/riwayat-peminjaman';

  return <Navigate to={route} replace />;
}

export function App() {
  const location = useLocation();

  // Portal Mahasiswa, Area Admin Jadwal, dan halaman autentikasi memakai layout mandiri tanpa Navbar ganda
  const isAuthRoute =
    location.pathname === '/login' ||
    location.pathname === '/register' ||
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
    location.pathname.startsWith('/admin');

  return (
    <JadwalProvider>
      {!isStandaloneSidebarRoute && (
        <Navbar
          brand={
            <Link
              to="/"
              style={{
                color: 'var(--color-ink-inverse)',
                fontFamily: 'var(--font-heading)',
                fontWeight: 700,
                fontSize: '1.25rem',
                letterSpacing: '-0.02em',
                textDecoration: 'none',
              }}
            >
              FRIDAY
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
        </Route>

        <Route
          element={
            <ProtectedRoute allowedRoles={['organization', 'organisasi']} />
          }
        >
          <Route element={<StudentWorkspaceLayout />}>
            <Route
              path="organisasi/peminjaman-barang"
              element={
                <PeminjamanBarangPage
                  key="organisasi"
                  verifiedRole="organisasi_mahasiswa"
                />
              }
            />
          </Route>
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
          <Route element={<StudentWorkspaceLayout />}>
            <Route path="user" element={<RoleHomeRoute />} />
            <Route index element={<RoleHomeRoute />} />
            <Route path="pj" element={<MahasiswaDashboardPage />} />
            <Route path="pj/" element={<MahasiswaDashboardPage />} />
            <Route path="organisasi" element={<MahasiswaDashboardPage />} />
            <Route path="organisasi/" element={<MahasiswaDashboardPage />} />
            <Route
              path="pj/peminjaman-ruangan"
              element={<Navigate to="/pj/ruangan" replace />}
            />
            <Route
              path="organisasi/peminjaman-ruangan"
              element={<Navigate to="/organisasi/ruangan" replace />}
            />
            <Route
              path="pj/riwayat-peminjaman"
              element={<RiwayatPeminjamanPage />}
            />
            <Route
              path="organisasi/riwayat-peminjaman"
              element={<RiwayatPeminjamanPage />}
            />
            <Route path="pj/log-aktivitas" element={<ActivityLogPage />} />
            <Route
              path="organisasi/log-aktivitas"
              element={<ActivityLogPage />}
            />
            <Route path="pj/pengaturan-akun" element={<PengaturanAkunPage />} />
            <Route
              path="organisasi/pengaturan-akun"
              element={<PengaturanAkunPage />}
            />
            <Route path="pj/ubah-kata-sandi" element={<ChangePasswordPage />} />
            <Route
              path="organisasi/ubah-kata-sandi"
              element={<ChangePasswordPage />}
            />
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
            <Route
              path="pengaturan-akun"
              element={<RoleSubRoute subpath="pengaturan-akun" />}
            />
            <Route
              path="ubah-kata-sandi"
              element={<RoleSubRoute subpath="ubah-kata-sandi" />}
            />
          </Route>
        </Route>

        {/* Portal PJ Mata Kuliah */}
        <Route
          path="/pj"
          element={
            <RoleGuard
              allowedRoles={['pj_mata_kuliah', 'student']}
              demoRole="pj_mata_kuliah"
            >
              <PjLayout />
            </RoleGuard>
          }
        >
          <Route path="jadwal" element={<PjMySchedulesPage />} />
          <Route path="ruangan" element={<PjRoomSelectionPage />} />
          <Route path="ruangan/ajukan" element={<PjScheduleChangeFormPage />} />
          <Route path="riwayat" element={<PjHistoryPage />} />
          <Route path="gabung" element={<PjMergeInboxPage />} />
        </Route>

        {/* Portal Organisasi */}
        <Route
          path="/organisasi"
          element={
            <RoleGuard
              allowedRoles={['organisasi', 'organization']}
              demoRole="organisasi"
            >
              <OrganisasiLayout />
            </RoleGuard>
          }
        >
          <Route path="ruangan" element={<OrganisasiRoomSelectionPage />} />
          <Route path="pengajuan" element={<OrganisasiLoansPage />} />
          <Route
            path="pengajuan/:loanId/bukti"
            element={<OrganisasiApprovalProofPage />}
          />
        </Route>

        <Route
          element={
            <ProtectedRoute
              allowedRoles={['super_admin', 'sarpras', 'arsip', 'admin']}
            />
          }
        >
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
            <Route path="ubah-kata-sandi" element={<ChangePasswordPage />} />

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
    </JadwalProvider>
  );
}
