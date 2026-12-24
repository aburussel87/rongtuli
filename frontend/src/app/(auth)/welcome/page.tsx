import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { WelcomeForm } from '@/features/auth/welcome-form';

export const metadata = { title: 'Welcome', robots: { index: false } };
export default function WelcomePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <WelcomeForm />
    </Suspense>
  );
}
