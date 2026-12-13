import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Separator,
} from '../../../shared/ui';
import { getDefaultHomeRoute } from '../api/authApi';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { useAuth } from '../hooks/useAuth';

export function ChangePasswordPage() {
  const auth = useAuth();
  const backPath = auth.data ? getDefaultHomeRoute(auth.data.role) : '/pj';

  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <Card>
        <CardHeader className="block pb-4">
          <CardTitle>Ubah Kata Sandi</CardTitle>
          <CardDescription className="mt-1">
            Gunakan kata sandi minimal 8 karakter yang sulit ditebak.
          </CardDescription>
        </CardHeader>
        <Separator className="mb-6" />
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
        <Separator className="mt-6" />
        <CardFooter className="pt-4">
          <Link
            to={backPath}
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Kembali</span>
          </Link>
        </CardFooter>
      </Card>
    </main>
  );
}
