import { Loader2, ShieldAlert } from 'lucide-react';
import { useContext, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button, Card } from '../../../shared/ui';
import {
  getDefaultHomeRoute,
  type AuthUser,
  type UserRole,
} from '../api/authApi';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { ProfileCompletionModal } from './ProfileCompletionModal';
import { ProfileGateActiveContext } from './ProfileGateContext';

type AllowedRole = Exclude<UserRole, null>;

export interface RoleGuardProps {
  allowedRoles: readonly AllowedRole[];
  demoRole?: AllowedRole;
  overrideUser?: AuthUser | null;
  children?: ReactNode;
}

function buildDemoUser(role: AllowedRole): AuthUser {
  if (role === 'admin') {
    return {
      id: 1,
      name: 'Admin Akademik',
      email: 'admin@friday.upi.edu',
      role: 'admin',
      nim_nip: 'ADM001',
      phone: null,
      is_active: true,
      study_program: null,
      active_pj_assignment: null,
    };
  }

  if (role === 'organisasi' || role === 'organization') {
    return {
      id: 3,
      name: 'Alya Rahmadani',
      email: 'org.hima@friday.upi.edu',
      role: 'organisasi',
      nim_nip: 'ORG001',
      phone: '081234567890',
      profile_completed_at: '2026-01-01T00:00:00.000Z',
      is_active: true,
      study_program: null,
      organization: {
        id: 10,
        code: 'HIMARPL',
        name: 'Himpunan Mahasiswa RPL',
        faculty: 'Kampus Cibiru',
        logo_url: null,
        contact_email: 'org.hima@friday.upi.edu',
        contact_phone: '081234567890',
      },
      active_pj_assignment: null,
    };
  }

  return {
    id: 2,
    name: 'Alya Rahmadani',
    email: 'pj.rpl@friday.upi.edu',
    role: 'pj_mata_kuliah',
    nim_nip: '2201024',
    study_program_id: 1,
    study_program: {
      id: 1,
      code: 'RPL',
      name: 'Rekayasa Perangkat Lunak',
      degree: 'S1',
    },
    phone: '081234567890',
    is_active: true,
    active_pj_assignment: {
      id: 1,
      schedule_requirement_id: 1,
      status: 'approved',
      rejection_reason: null,
      course_code: 'RPL301',
      course_name: 'Verifikasi dan Validasi Perangkat Lunak',
      class_name: '5A',
      lecturer_name: 'Dr. Andi Wijaya',
      lecturer_nip: '198701012018011001',
    },
  };
}

function ForbiddenView({ user }: { user: AuthUser }) {
  const homePath = getDefaultHomeRoute(user.role);

  return (
    <div
      style={{
        maxWidth: '34rem',
        margin: 'var(--space-12) auto',
        padding: '0 var(--space-4)',
      }}
    >
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            marginBottom: 'var(--space-4)',
          }}
        >
          <ShieldAlert
            size={24}
            strokeWidth={1.9}
            style={{ color: 'var(--color-danger)' }}
            aria-hidden="true"
          />
          <h4 style={{ margin: 0 }}>Akses Ditolak (403)</h4>
        </div>

        <Alert tone="danger" style={{ marginBottom: 'var(--space-4)' }}>
          Akun Anda dengan peran <strong>{user.role ?? 'tanpa peran'}</strong>{' '}
          tidak memiliki izin untuk membuka halaman ini.
        </Alert>

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Link to={homePath}>
            <Button variant="primary" size="md">
              Kembali ke Beranda Peran Saya
            </Button>
          </Link>
          <Link to="/login">
            <Button variant="outline" size="md">
              Ganti Akun
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

function AuthenticatedRoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly AllowedRole[];
  children?: ReactNode;
}) {
  const location = useLocation();
  const hasParentGate = useContext(ProfileGateActiveContext);
  const { data: user, isLoading, error } = useCurrentUser(true);

  if (isLoading) {
    return (
      <div
        style={{
          maxWidth: '28rem',
          margin: 'var(--space-12) auto',
          padding: '0 var(--space-4)',
        }}
      >
        <Card>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            <Loader2 size={18} aria-hidden="true" />
            <span>Memeriksa sesi pengguna...</span>
          </div>
        </Card>
      </div>
    );
  }

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!user) {
    return (
      <div
        style={{
          maxWidth: '32rem',
          margin: 'var(--space-12) auto',
          padding: '0 var(--space-4)',
        }}
      >
        <Card>
          <Alert tone="warning" style={{ marginBottom: 'var(--space-4)' }}>
            Sesi tidak tersedia atau server belum terhubung. Silakan masuk
            kembali.
          </Alert>
          <Link to="/login">
            <Button variant="primary" size="md">
              Ke Halaman Masuk
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (!user.role || !allowedRoles.includes(user.role)) {
    return <ForbiddenView user={user} />;
  }

  const showProfileModal = !hasParentGate && user.profile_completed_at === null;

  return (
    <ProfileGateActiveContext.Provider value={true}>
      {children ?? <Outlet />}
      {showProfileModal ? <ProfileCompletionModal user={user} /> : null}
    </ProfileGateActiveContext.Provider>
  );
}

export function RoleGuard({
  allowedRoles,
  demoRole,
  overrideUser,
  children,
}: RoleGuardProps) {
  const location = useLocation();

  if (overrideUser !== undefined) {
    if (overrideUser === null) {
      return (
        <Navigate to="/login" state={{ from: location.pathname }} replace />
      );
    }
    if (!overrideUser.role || !allowedRoles.includes(overrideUser.role)) {
      return <ForbiddenView user={overrideUser} />;
    }
    return <>{children ?? <Outlet />}</>;
  }

  if (import.meta.env.VITE_API_ORIGIN) {
    return (
      <AuthenticatedRoleGuard allowedRoles={allowedRoles}>
        {children}
      </AuthenticatedRoleGuard>
    );
  }

  const demoUser = buildDemoUser(demoRole ?? allowedRoles[0]);
  if (!demoUser.role || !allowedRoles.includes(demoUser.role)) {
    return <ForbiddenView user={demoUser} />;
  }

  return <>{children ?? <Outlet />}</>;
}
