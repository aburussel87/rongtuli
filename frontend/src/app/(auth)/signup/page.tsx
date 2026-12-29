import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { AuthForm } from '@/features/auth/auth-form';

export const metadata = { title: 'Sign up' };
export default function SignupPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
