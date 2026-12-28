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
  overrideUser?: AuthUser | null;
  children?: ReactNode;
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
  overrideUser,
  children,
}: RoleGuardProps) {
  const location = useLocation();

  if (import.meta.env.MODE === 'test' && overrideUser !== undefined) {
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

  return (
    <AuthenticatedRoleGuard allowedRoles={allowedRoles}>
      {children}
    </AuthenticatedRoleGuard>
  );
}
