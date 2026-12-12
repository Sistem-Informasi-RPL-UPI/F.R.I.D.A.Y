import { Navigate } from 'react-router';
import { getDefaultHomeRoute } from '../api/authApi';
import { useAuth } from '../hooks/useAuth';

export function CompleteProfilePage() {
  const auth = useAuth();
  const user = auth.data;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const target = user.active_pj_assignment
    ? '/pj/jadwal'
    : getDefaultHomeRoute(user.role);

  return <Navigate to={target} replace />;
}
