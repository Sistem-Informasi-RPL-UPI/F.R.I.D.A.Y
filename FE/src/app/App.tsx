import { FileQuestionMark, House } from 'lucide-react';
import { Link, Navigate, Route, Routes, useMatch } from 'react-router';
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
import { KelolaDosenPage } from '../features/dosen';
import { IntegratorPage } from '../features/integrator';
import {
  JadwalMatriksPage,
  PublicPetaJadwalPage,
} from '../features/jadwal-matriks';
import { KetersediaanDosenPage } from '../features/ketersediaan-dosen';
import { ActivityLogPage } from '../features/activity-log';
import {
  MahasiswaDashboardPage,
  PengaturanAkunPage,
  RiwayatPeminjamanPage,
} from '../features/mahasiswa';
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
import { JadwalProvider } from '../shared/jadwal';
import { PageFallback } from '../shared/components';
import { buttonVariants, GlobalDownloadDialog } from '../shared/ui';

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
  const matrixRoute = useMatch('/admin/jadwal/matriks');

  return (
    <JadwalProvider refreshOnEnter={Boolean(matrixRoute)}>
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
          path="*"
          element={
            <PageFallback
              icon={FileQuestionMark}
              title="Halaman tidak ditemukan"
              description="Alamat halaman mungkin salah atau sudah berubah. Periksa kembali tautan Anda atau buka beranda SIPPP."
            >
              <Link to="/" className={buttonVariants()}>
                <House size={18} aria-hidden="true" />
                Kembali ke beranda
              </Link>
            </PageFallback>
          }
        />
      </Routes>
      <GlobalDownloadDialog />
    </JadwalProvider>
  );
}
