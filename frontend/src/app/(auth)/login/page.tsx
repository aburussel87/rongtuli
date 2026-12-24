import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { AuthForm } from '@/features/auth/auth-form';

export const metadata = { title: 'Log in' };
export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
