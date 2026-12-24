import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { MyCommissions } from '@/features/commissions/my-commissions';

export default function CommissionsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <MyCommissions />
    </Suspense>
  );
}
