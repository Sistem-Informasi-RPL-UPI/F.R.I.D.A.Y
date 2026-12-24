import { useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { authQueryKey, type AuthUser } from '../api/authApi';
import { useAuth } from '../hooks/useAuth';
import { AuthenticationLoadingState } from './AuthenticationLoadingState';
import { ProfileCompletionModal } from './ProfileCompletionModal';
import { ProfileGateActiveContext } from './ProfileGateContext';
import { SessionErrorState } from './SessionErrorState';
import { AccessDeniedState } from '../pages/UnauthorizedPage';
import { ApiError } from '../../../shared/api/client';
import { OnboardingProvider } from '../../../shared/onboarding';

export interface ProtectedRouteProps {
  allowedRoles?: AuthUser['role'][];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const auth = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const hasParentGate = useContext(ProfileGateActiveContext);
  const isInactiveAccountError =
    auth.isError &&
    auth.error instanceof ApiError &&
    auth.error.status === 403 &&
    auth.error.code === 'account_inactive';

  useEffect(() => {
    if (isInactiveAccountError) {
      queryClient.setQueryData(authQueryKey, null);
    }
  }, [isInactiveAccountError, queryClient]);

  if (auth.isPending) {
    return (
      <AuthenticationLoadingState
        paused={auth.isPaused}
        embedded={hasParentGate}
      />
    );
  }
  if (isInactiveAccountError) {
    return (
      <Navigate to="/login" replace state={{ notice: auth.error.message }} />
    );
  }
  if (auth.isError) {
    if (isUnauthorizedError(auth.error)) {
      return <AccessDeniedState role={auth.data?.role} />;
    }
    return (
      <SessionErrorState
        embedded={hasParentGate}
        error={auth.error}
        isFetching={auth.isFetching}
        onRetry={() => void auth.refetch()}
      />
    );
  }
  if (!auth.data) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: `${location.pathname}${location.search}${location.hash}`,
        }}
      />
    );
  }
  if (allowedRoles && !allowedRoles.includes(auth.data.role)) {
    return <AccessDeniedState role={auth.data.role} />;
  }
  if (
    auth.data.is_active !== true ||
    (auth.data.role === 'student' && !auth.data.email_verified_at)
  ) {
    return <AccessDeniedState role={auth.data.role} />;
  }
  const showProfileModal =
    !hasParentGate && auth.data.profile_completed_at === null;

  const content = (
    <ProfileGateActiveContext.Provider value={true}>
      <Outlet />
      {showProfileModal ? <ProfileCompletionModal user={auth.data} /> : null}
    </ProfileGateActiveContext.Provider>
  );

  if (hasParentGate) {
    return content;
  }

  return (
    <OnboardingProvider user={auth.data} blocked={showProfileModal}>
      {content}
    </OnboardingProvider>
  );
}

export function isUnauthorizedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}
