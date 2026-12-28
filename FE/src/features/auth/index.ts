export {
  AUTH_ME_QUERY_KEY,
  authQueryKey,
  changePassword,
  fetchMe,
  fetchStudyPrograms,
  getDefaultHomeRoute,
  login,
  logout,
  requestPasswordReset,
  resetPassword,
  updateProfile,
  type ApiResource,
  type AuthActivePjAssignment,
  type AuthStudyProgram,
  type AuthUser,
  type OrganizationProfile,
  type ProfileCompletionInput,
  type UserRole,
} from './api/authApi';
export { RoleGuard, type RoleGuardProps } from './components/RoleGuard';
export { ProtectedRoute } from './components/ProtectedRoute';
export { ProfileBiodataForm } from './components/ProfileBiodataForm';
export { AccountSettings } from './components/AccountSettings';
export { ProfileCompletionModal } from './components/ProfileCompletionModal';
export { StudentWorkspaceLayout } from './components/StudentWorkspaceLayout';
export { AdminWorkspaceLayout } from './components/AdminWorkspaceLayout';
export { useLogoutDialog } from './hooks/useLogoutDialog';
export { useAuth, useLogout } from './hooks/useAuth';
export { useCurrentUser } from './hooks/useCurrentUser';
export { LoginPage } from './pages/LoginPage';
export { AboutPage } from './pages/AboutPage';
export { RegisterPage } from './pages/RegisterPage';
export { CompleteProfilePage } from './pages/CompleteProfilePage';
export { ForgotPasswordPage } from './pages/ForgotPasswordPage';
export { ResetPasswordPage } from './pages/ResetPasswordPage';
export { AccountManagementPage } from './pages/AccountManagementPage';
export { UnauthorizedPage } from './pages/UnauthorizedPage';
