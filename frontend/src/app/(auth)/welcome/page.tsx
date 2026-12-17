import { Suspense } from 'react';
import { WelcomeForm } from '@/components/welcome-form';

export const metadata = { title: 'Welcome', robots: { index: false } };
export default function WelcomePage() {
  return (
    <Suspense>
      <WelcomeForm />
    </Suspense>
  );
}
