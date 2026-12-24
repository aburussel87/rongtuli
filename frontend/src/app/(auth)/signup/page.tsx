import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { AuthForm } from '@/features/auth/auth-form';

export const metadata = { title: 'Sign up' };
export default function SignupPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
