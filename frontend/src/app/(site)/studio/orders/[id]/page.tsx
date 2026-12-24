'use client';
import { useParams } from 'next/navigation';
import { RequireLogin } from '@/features/auth/require-login';
import { OrderView } from '@/features/orders/order-view';

export default function StudioOrderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireLogin>
      <OrderView id={id} as="seller" />
    </RequireLogin>
  );
}
