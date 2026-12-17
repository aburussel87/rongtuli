'use client';
import { useParams } from 'next/navigation';
import { OrderView } from '@/components/order-view';
import { RequireLogin } from '@/components/require-login';

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireLogin>
      <OrderView id={id} as="buyer" />
    </RequireLogin>
  );
}
