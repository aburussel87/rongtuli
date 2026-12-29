import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { WelcomeForm } from '@/features/auth/welcome-form';

export const metadata = { title: 'Welcome', robots: { index: false } };
export default function WelcomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WelcomeForm />
    </Suspense>
  );
}
