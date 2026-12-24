import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { CheckoutForm } from '@/features/checkout/checkout-form';

export default function CheckoutPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <CheckoutForm />
    </Suspense>
  );
}
