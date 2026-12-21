import { LogIn, UserRoundX } from 'lucide-react';
import { useContext, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { ApiError } from '../../../shared/api/client';
import { PageFallback } from '../../../shared/components';
import { buttonVariants } from '../../../shared/ui';
import type { AuthUser, UserRole } from '../api/authApi';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { AccessDeniedState } from '../pages/UnauthorizedPage';
import { AuthenticationLoadingState } from './AuthenticationLoadingState';
import { ProfileCompletionModal } from './ProfileCompletionModal';
import { ProfileGateActiveContext } from './ProfileGateContext';
import { SessionErrorState } from './SessionErrorState';

type AllowedRole = Exclude<UserRole, null>;

export interface RoleGuardProps {
  allowedRoles: readonly AllowedRole[];
  demoRole?: AllowedRole;
  overrideUser?: AuthUser | null;
  children?: ReactNode;
}

function buildDemoUser(role: AllowedRole): AuthUser {
  if (role === 'super_admin' || role === 'akademik') {
    return {
      id: 1,
      name: 'Admin Akademik',
      email: role === 'akademik' ? 'akademik@upi.edu' : 'admin@upi.edu',
      role,
      nim_nip: 'ADM001',
      phone: null,
      is_active: true,
      study_program: null,
      active_pj_assignment: null,
    };
  }

  if (role === 'organization') {
    return {
      id: 3,
      name: 'Alya Rahmadani',
      email: 'ormawa@upi.edu',
      role: 'organization',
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
        contact_email: 'ormawa@upi.edu',
        contact_phone: '081234567890',
      },
      active_pj_assignment: null,
    };
  }

  return {
    id: 2,
    name: 'Alya Rahmadani',
    email: 'mahasiswa@upi.edu',
    role: 'student',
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

function AuthenticatedRoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly AllowedRole[];
  children?: ReactNode;
}) {
  const location = useLocation();
  const hasParentGate = useContext(ProfileGateActiveContext);
  const auth = useCurrentUser(true);
  const { data: user, error } = auth;

  if (auth.isPending) {
    return (
      <AuthenticationLoadingState
        paused={auth.isPaused}
        embedded={hasParentGate}
      />
    );
  }

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!user) {
    if (error instanceof ApiError && error.status === 403) {
      return <AccessDeniedState />;
    }
    if (error) {
      return (
        <SessionErrorState
          embedded={hasParentGate}
          error={error}
          isFetching={auth.isFetching}
          onRetry={() => void auth.refetch()}
        />
      );
    }
    return (
      <PageFallback
        embedded={hasParentGate}
        icon={UserRoundX}
        title="Sesi tidak tersedia"
        description="Silakan masuk kembali untuk melanjutkan ke SIPPP."
      >
        <Link to="/login" className={buttonVariants()}>
          <LogIn size={18} aria-hidden="true" />
          Ke halaman masuk
        </Link>
      </PageFallback>
    );
  }

  if (!user.role || !allowedRoles.includes(user.role)) {
    return <AccessDeniedState role={user.role} allowSwitch />;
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
      return <AccessDeniedState role={overrideUser.role} allowSwitch />;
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
    return <AccessDeniedState role={demoUser.role} allowSwitch />;
  }

  return <>{children ?? <Outlet />}</>;
}
