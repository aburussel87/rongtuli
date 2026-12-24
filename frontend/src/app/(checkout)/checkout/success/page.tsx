import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { CheckoutSuccess } from '@/features/checkout/checkout-success';

export default function SuccessPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <CheckoutSuccess />
    </Suspense>
  );
}
