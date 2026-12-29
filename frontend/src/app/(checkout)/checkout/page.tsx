import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { CheckoutForm } from '@/features/checkout/checkout-form';

export default function CheckoutPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CheckoutForm />
    </Suspense>
  );
}
