import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { MyCommissions } from '@/features/commissions/my-commissions';

export default function CommissionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyCommissions />
    </Suspense>
  );
}
