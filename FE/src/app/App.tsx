import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import {
  AdminDashboardPage,
  AdminNotifikasiPage,
  AdminPeminjamanBarangPage,
  AdminPeminjamanRuanganPage,
  AdminPengaturanAkunPage,
  AdminRiwayatLayananPage,
} from '../features/admin-portal';
import {
  AdminWorkspaceLayout,
  AccountManagementPage,
  ChangePasswordPage,
  EmailVerificationPage,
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
import { JadwalMatriksPage } from '../features/jadwal-matriks';
import { KetersediaanDosenPage } from '../features/ketersediaan-dosen';
import { LoansPage } from '../features/loans';
import { ActivityLogPage } from '../features/activity-log';
import {
  MahasiswaDashboardPage,
  PeminjamanBarangPage,
  PeminjamanRuanganPage,
  PengaturanAkunPage,
  RiwayatPeminjamanPage,
} from '../features/mahasiswa';
import { MindMappingPage } from '../features/mind-mapping';
import {
  ReferensiRuanganPage,
  SettingWaktuPage,
} from '../features/pengaturan-waktu';
import { SchedulingPage } from '../features/scheduling';
import { JadwalProvider } from '../shared/jadwal';
import { Button, Navbar } from '../shared/ui';

export function App() {
  const location = useLocation();

  // Portal Mahasiswa & Area Admin Jadwal menampilkan layout sidebar mandiri (light theme 1440w) tanpa Navbar ganda
  const isStandaloneSidebarRoute =
    location.pathname === '/' ||
    location.pathname === '/peminjaman-barang' ||
    location.pathname === '/peminjaman-ruangan' ||
    location.pathname === '/riwayat-peminjaman' ||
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
        <Route
          element={
            <ProtectedRoute allowedRoles={['student', 'organization']} />
          }
        >
          <Route element={<StudentWorkspaceLayout />}>
            <Route index element={<MahasiswaDashboardPage />} />
            <Route
              path="peminjaman-barang"
              element={<PeminjamanBarangPage />}
            />
            <Route
              path="peminjaman-ruangan"
              element={<PeminjamanRuanganPage />}
            />
            <Route
              path="riwayat-peminjaman"
              element={<RiwayatPeminjamanPage />}
            />
            <Route path="log-aktivitas" element={<ActivityLogPage />} />
            <Route path="pengaturan-akun" element={<PengaturanAkunPage />} />
            <Route path="ubah-kata-sandi" element={<ChangePasswordPage />} />
          </Route>
        </Route>

        <Route
          element={<ProtectedRoute allowedRoles={['super_admin', 'sarpras']} />}
        >
          <Route path="/admin" element={<AdminWorkspaceLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route
              path="peminjaman-barang"
              element={<AdminPeminjamanBarangPage />}
            />
            <Route
              path="peminjaman-ruangan"
              element={<AdminPeminjamanRuanganPage />}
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

            <Route element={<ProtectedRoute allowedRoles={['super_admin']} />}>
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

        <Route
          path="/login"
          element={
            <main>
              <LoginPage />
            </main>
          }
        />
        <Route
          path="/register"
          element={
            <main>
              <RegisterPage />
            </main>
          }
        />
        <Route
          path="/verify-email"
          element={
            <main>
              <EmailVerificationPage />
            </main>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <main>
              <ForgotPasswordPage />
            </main>
          }
        />
        <Route
          path="/reset-password"
          element={
            <main>
              <ResetPasswordPage />
            </main>
          }
        />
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
