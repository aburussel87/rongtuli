'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Empty, ErrorBox } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { del, get, patch } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { CartItemRow } from './cart-item-row';
import { CartSummary } from './cart-summary';
import type { CartData } from './types';

export function CartView() {
  const { me, loading } = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const { gate, dialog } = useAdultGate();
  useEffect(() => {
    if (!loading && !me) router.replace('/login?next=/cart');
  }, [loading, me, router]);
  const cart = useQuery({
    queryKey: ['cart'],
    queryFn: () => get<CartData>('/cart'),
    enabled: !!me,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['cart'] });
    void qc.invalidateQueries({ queryKey: ['counts'] });
  };
  const update = useMutation({ mutationFn: ({ id, quantity }: { id: string; quantity: number }) => patch(`/cart/${id}`, { quantity }), onSettled: refresh });
  const remove = useMutation({ mutationFn: (id: string) => del(`/cart/${id}`), onSettled: refresh });

  if (loading || cart.isLoading) return <PageSkeleton />;
  const data = cart.data;
  if (!data || data.items.length === 0) {
    return (
      <div>
        <PageHeader title="Your cart" />
        <ErrorBox error={cart.error} />
        <Empty title="Your cart is empty" body="Paintings, prints and digital originals you add will wait here." action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Your cart" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="min-w-0 space-y-3">
          {data.items.map((i) => (
            <CartItemRow key={i.id} item={i} onQuantity={(quantity) => update.mutate({ id: i.id, quantity })} onRemove={() => remove.mutate(i.id)} />
          ))}
        </ul>
        <CartSummary data={data} onCheckout={() => gate(() => router.push('/checkout'))} />
      </div>
      {dialog}
    </div>
  );
}
