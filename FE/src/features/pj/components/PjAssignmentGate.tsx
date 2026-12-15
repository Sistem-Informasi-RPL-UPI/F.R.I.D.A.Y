import { Outlet } from 'react-router';
import { shouldUseBackendApi } from '../../../shared/api/client';
import { useAuth } from '../../auth';
import { PjClaimForm } from './PjClaimForm';
import '../styles/pjPortal.css';

export function PjAssignmentGate() {
  const auth = useAuth();
  const needsToken =
    shouldUseBackendApi() &&
    (auth.data?.role === 'student' || auth.data?.role === 'pj_mata_kuliah') &&
    !auth.data.active_pj_assignment;

  return needsToken ? <PjClaimForm /> : <Outlet />;
}
