import { AccountSettings, useAuth } from '../../auth';

export function AdminPengaturanAkunPage() {
  const { data: user } = useAuth();
  return user ? <AccountSettings user={user} /> : null;
}
