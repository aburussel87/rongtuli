'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAdultGate } from '@/components/actions';
import { Trash } from '@/components/icons';
import { Empty, ErrorBox, PageLoader } from '@/components/ui';
import { del, get, patch } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { money } from '@/lib/format';
import type { ListingType } from '@/lib/types';

export interface CartItem {
  id: string;
  quantity: number;
  listingId: string;
  type: ListingType;
  name: string;
  details: string | null;
  priceCents: number;
  shippingCents: number;
  remaining: number | null;
  available: boolean;
  problem: string | null;
  artwork: { id: string; slug: string; title: string; imageUrl: string | null };
  artist: { username: string; displayName: string };
}

export default function CartPage() {
  const { me, loading } = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const { gate, dialog } = useAdultGate();
  useEffect(() => {
    if (!loading && !me) router.replace('/login?next=/cart');
  }, [loading, me, router]);
  const cart = useQuery({
    queryKey: ['cart'],
    queryFn: () => get<{ items: CartItem[]; subtotalCents: number; shippingCents: number }>('/cart'),
    enabled: !!me,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['cart'] });
    void qc.invalidateQueries({ queryKey: ['counts'] });
  };
  const update = useMutation({ mutationFn: ({ id, quantity }: { id: string; quantity: number }) => patch(`/cart/${id}`, { quantity }), onSettled: refresh });
  const remove = useMutation({ mutationFn: (id: string) => del(`/cart/${id}`), onSettled: refresh });

  if (loading || cart.isLoading) return <PageLoader />;
  const data = cart.data;
  if (!data || data.items.length === 0) {
    return (
      <div>
        <h1 className="h1 mb-5">Your cart</h1>
        <ErrorBox error={cart.error} />
        <Empty title="Your cart is empty" body="Originals, prints and downloads you add will wait here." action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />
      </div>
    );
  }
  const anyAvailable = data.items.some((i) => i.available);

  return (
    <div>
      <h1 className="h1 mb-5">Your cart</h1>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="min-w-0 space-y-3">
          {data.items.map((i) => (
            <li key={i.id} className={`card flex min-w-0 gap-4 p-3 sm:p-4 ${i.available ? '' : 'opacity-70'}`}>
              <Link href={`/art/${i.artwork.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-surface-2 sm:h-24 sm:w-24">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.artwork.imageUrl && <img src={i.artwork.imageUrl} alt="" className="h-full w-full object-cover" />}
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/art/${i.artwork.slug}`} className="block truncate font-bold hover:underline">
                  {i.artwork.title}
                </Link>
                <p className="truncate text-sm text-muted">
                  {i.name} · by {i.artist.displayName}
                </p>
                {i.problem ? (
                  <p className="mt-1 text-sm font-medium text-bad">{i.problem}</p>
                ) : (
                  <p className="mt-1 text-sm">
                    <span className="font-bold">{money(i.priceCents)}</span>
                    {i.shippingCents > 0 && <span className="text-muted"> + {money(i.shippingCents)} shipping</span>}
                  </p>
                )}
                <div className="mt-2 flex items-center gap-3">
                  {i.type === 'PRINT' && i.available && (
                    <label className="flex items-center gap-2 text-sm">
                      <span className="text-muted">Qty</span>
                      <select
                        className="field h-9 w-20 py-0"
                        value={i.quantity}
                        onChange={(e) => update.mutate({ id: i.id, quantity: Number(e.target.value) })}
                      >
                        {Array.from({ length: Math.min(10, i.remaining ?? 10) }, (_, n) => n + 1).map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button className="btn btn-ghost btn-sm text-bad" onClick={() => remove.mutate(i.id)} aria-label={`Remove ${i.artwork.title}`}>
                    <Trash size={15} /> Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <aside className="min-w-0">
          <div className="card sticky top-24 p-5">
            <h2 className="h2 mb-3">Summary</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Items</dt>
                <dd className="font-semibold">{money(data.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Shipping</dt>
                <dd className="font-semibold">{data.shippingCents ? money(data.shippingCents) : 'Free'}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-bold">Total</dt>
                <dd className="font-extrabold">{money(data.subtotalCents + data.shippingCents)}</dd>
              </div>
            </dl>
            <p className="hint">Discount codes can be added at checkout.</p>
            <button className="btn btn-primary mt-4 h-12 w-full text-base" disabled={!anyAvailable} onClick={() => gate(() => router.push('/checkout'))}>
              Checkout
            </button>
            {!anyAvailable && <p className="mt-2 text-center text-xs text-bad">Remove unavailable items to continue.</p>}
          </div>
        </aside>
      </div>
      {dialog}
    </div>
  );
}
