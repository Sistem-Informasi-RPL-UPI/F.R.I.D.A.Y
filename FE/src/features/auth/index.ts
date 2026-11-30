export { LoginPage } from './pages/LoginPage';
export { RegisterPage } from './pages/RegisterPage';
export { EmailVerificationPage } from './pages/EmailVerificationPage';
export { ForgotPasswordPage } from './pages/ForgotPasswordPage';
export { ResetPasswordPage } from './pages/ResetPasswordPage';
export { ChangePasswordPage } from './pages/ChangePasswordPage';
export { AccountManagementPage } from './pages/AccountManagementPage';
export { UnauthorizedPage } from './pages/UnauthorizedPage';
export { ProtectedRoute } from './components/ProtectedRoute';
export { StudentWorkspaceLayout } from './components/StudentWorkspaceLayout';
export { AdminWorkspaceLayout } from './components/AdminWorkspaceLayout';
export { useAuth, useLogout } from './hooks/useAuth';
export {
  authQueryKey,
  fetchMe,
  login,
  logout,
  type AuthUser,
} from './api/authApi';
