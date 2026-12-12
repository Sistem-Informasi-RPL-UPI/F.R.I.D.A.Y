import { useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { authQueryKey, type AuthUser } from '../api/authApi';
import { useAuth } from '../hooks/useAuth';
import { AuthenticationLoadingState } from './AuthenticationLoadingState';
import { ProfileCompletionModal } from './ProfileCompletionModal';
import { ProfileGateActiveContext } from './ProfileGateContext';
import { UnauthorizedPage } from '../pages/UnauthorizedPage';
import { ApiError } from '../../../shared/api/client';
import { Alert, Button } from '../../../shared/ui';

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
    return <AuthenticationLoadingState />;
  }
  if (isInactiveAccountError) {
    return (
      <Navigate to="/login" replace state={{ notice: auth.error.message }} />
    );
  }
  if (auth.isError) {
    if (isUnauthorizedError(auth.error)) {
      return <UnauthorizedPage />;
    }
    return (
      <main className="auth-error-state">
        <div className="ds-card auth-error-state__card">
          <Alert tone="danger">
            Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba
            lagi.
          </Alert>
          <div className="auth-error-state__actions">
            <Button type="button" onClick={() => void auth.refetch()}>
              Coba lagi
            </Button>
          </div>
        </div>
      </main>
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
    return <UnauthorizedPage />;
  }
  if (
    auth.data.is_active !== true ||
    (auth.data.role === 'student' && !auth.data.email_verified_at)
  ) {
    return <UnauthorizedPage />;
  }
  const showProfileModal =
    !hasParentGate && auth.data.profile_completed_at === null;

  return (
    <ProfileGateActiveContext.Provider value={true}>
      <Outlet />
      {showProfileModal ? <ProfileCompletionModal user={auth.data} /> : null}
    </ProfileGateActiveContext.Provider>
  );
}

export function isUnauthorizedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}
