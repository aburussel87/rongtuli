import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { CheckoutSuccess } from '@/features/checkout/checkout-success';

export default function SuccessPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CheckoutSuccess />
    </Suspense>
  );
}
