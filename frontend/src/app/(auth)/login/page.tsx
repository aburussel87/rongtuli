import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { AuthForm } from '@/features/auth/auth-form';

export const metadata = { title: 'Log in' };
export default function LoginPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
