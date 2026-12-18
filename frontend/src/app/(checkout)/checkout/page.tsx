'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useAdultGate } from '@/components/actions';
import { Empty, ErrorBox, Field, PageLoader } from '@/components/ui';
import { ApiError, api, post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { money } from '@/lib/format';
import type { ListingType } from '@/lib/types';

interface Quote {
  items: {
    listingId: string;
    quantity: number;
    type: ListingType;
    name: string;
    priceCents: number;
    shippingCents: number;
    returnDays: number | null;
    artwork: { id: string; slug: string; title: string; imageUrl: string | null };
    artist: { username: string; displayName: string };
  }[];
  sellers: { sellerId: string; sellerName: string; totalCents: number }[];
  discount: { code: string; percentOff: number } | null;
  needsShipping: boolean;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
}

const COUNTRIES = ['United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'Netherlands', 'Spain', 'Italy', 'Ireland', 'Nigeria', 'India', 'Bangladesh', 'Japan', 'South Korea', 'Mexico', 'Brazil', 'Other'];

function Checkout() {
  const params = useSearchParams();
  const listing = params.get('listing');
  const router = useRouter();
  const qc = useQueryClient();
  const { me, loading } = useMe();
  const { gate, dialog } = useAdultGate();
  const items = useMemo(() => (listing ? [{ listingId: listing, quantity: 1 }] : undefined), [listing]);
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState<string | undefined>();
  const [email, setEmail] = useState('');
  const [ship, setShip] = useState({ name: '', street: '', city: '', postcode: '', country: 'United States' });

  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=${encodeURIComponent(`/checkout${listing ? `?listing=${listing}` : ''}`)}`);
    if (me && !email) {
      setEmail(me.email);
      setShip((s) => ({ ...s, name: s.name || me.displayName }));
    }
  }, [loading, me, router, listing, email]);

  const quote = useQuery({
    queryKey: ['quote', listing, applied],
    queryFn: () => post<Quote>('/checkout/quote', { items, discountCode: applied }),
    enabled: !!me,
    retry: false,
  });
  // A bad code shouldn't block checkout: drop it and show why.
  const codeError = applied && quote.error instanceof ApiError && /discount/i.test(quote.error.message) ? quote.error.message : null;
  useEffect(() => {
    if (codeError) setApplied(undefined);
  }, [codeError]);
  const [codeMsg, setCodeMsg] = useState<string | null>(null);
  useEffect(() => {
    if (codeError) setCodeMsg(codeError);
  }, [codeError]);

  // One key per visit to this page: a double-click or a retry after a dropped connection
  // reuses it, so the server answers with the first payment instead of charging twice.
  const [payKey] = useState(() => crypto.randomUUID());
  const pay = useMutation({
    mutationFn: () =>
      api<{ orders: { id: string; number: number }[] }>('/checkout', {
        method: 'POST',
        headers: { 'Idempotency-Key': payKey },
        body: {
          items,
          discountCode: applied,
          contactEmail: email,
          shipping: quote.data?.needsShipping ? ship : undefined,
        },
      }),
    onSuccess: (r) => {
      // Buying from the cart empties it: update the header badge now rather than after a refetch.
      if (!listing) qc.setQueryData(['counts'], (old: { cart: number } | undefined) => (old ? { ...old, cart: 0 } : old));
      void qc.invalidateQueries({ queryKey: ['cart'] });
      void qc.invalidateQueries({ queryKey: ['counts'] });
      void qc.invalidateQueries({ queryKey: ['orders'] });
      router.replace(`/checkout/success?orders=${r.orders.map((o) => `${o.id}:${o.number}`).join(',')}`);
    },
  });

  if (loading || quote.isLoading) return <PageLoader />;
  if (quote.error && !codeError) {
    return <Empty title="We couldn't start checkout" body={(quote.error as Error).message} action={<Link href="/cart" className="btn btn-primary">Back to cart</Link>} />;
  }
  const q = quote.data;
  if (!q) return <PageLoader />;

  return (
    <form
      className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px]"
      onSubmit={(e) => {
        e.preventDefault();
        gate(() => pay.mutate());
      }}
    >
      <div className="min-w-0 space-y-6">
        <h1 className="h1">Checkout</h1>
        <section className="card space-y-4 p-5">
          <h2 className="h2">Contact</h2>
          <Field label="Email for receipts and updates" htmlFor="email">
            <input id="email" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
        </section>

        {q.needsShipping && (
          <section className="card space-y-4 p-5">
            <h2 className="h2">Shipping address</h2>
            <Field label="Full name" htmlFor="name">
              <input id="name" required maxLength={100} className="field" autoComplete="name" value={ship.name} onChange={(e) => setShip({ ...ship, name: e.target.value })} />
            </Field>
            <Field label="Street address" htmlFor="street">
              <input id="street" required maxLength={200} className="field" autoComplete="street-address" value={ship.street} onChange={(e) => setShip({ ...ship, street: e.target.value })} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="City" htmlFor="city">
                <input id="city" required maxLength={100} className="field" autoComplete="address-level2" value={ship.city} onChange={(e) => setShip({ ...ship, city: e.target.value })} />
              </Field>
              <Field label="Postcode" htmlFor="postcode">
                <input id="postcode" required maxLength={20} className="field" autoComplete="postal-code" value={ship.postcode} onChange={(e) => setShip({ ...ship, postcode: e.target.value })} />
              </Field>
              <Field label="Country" htmlFor="country">
                <select id="country" className="field" autoComplete="country-name" value={ship.country} onChange={(e) => setShip({ ...ship, country: e.target.value })}>
                  {COUNTRIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </div>
          </section>
        )}

        <section className="card space-y-3 p-5">
          <h2 className="h2">Payment</h2>
          <div className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
            <p className="font-bold">Test mode: no card needed</p>
            <p className="mt-0.5">This demo store doesn't take real payments. Pressing Pay places the order as if the payment succeeded. Rongtuli never stores card details.</p>
          </div>
        </section>
      </div>

      <aside className="min-w-0">
        <div className="card sticky top-6 p-5">
          <h2 className="h2 mb-4">Order summary</h2>
          <ul className="space-y-3">
            {q.items.map((i) => (
              <li key={i.listingId} className="flex min-w-0 gap-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.artwork.imageUrl && <img src={i.artwork.imageUrl} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-bold">{i.artwork.title}</p>
                  <p className="truncate text-muted">
                    {i.name}
                    {i.quantity > 1 ? ` × ${i.quantity}` : ''}
                  </p>
                  <p className="truncate text-xs text-muted">by {i.artist.displayName}</p>
                </div>
                <p className="shrink-0 text-sm font-bold">{money(i.priceCents * i.quantity)}</p>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex gap-2">
            <input
              className="field min-w-0 flex-1 uppercase"
              placeholder="Discount code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodeMsg(null);
              }}
              aria-label="Discount code"
            />
            <button
              type="button"
              className="btn btn-soft"
              disabled={!code.trim()}
              onClick={() => {
                setCodeMsg(null);
                setApplied(code.trim().toUpperCase());
              }}
            >
              Apply
            </button>
          </div>
          {codeMsg && <p className="mt-1 text-xs text-bad">{codeMsg}</p>}
          {q.discount && <p className="mt-1 text-xs text-good">{q.discount.code}: {q.discount.percentOff}% off items</p>}

          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="font-semibold">{money(q.subtotalCents)}</dd>
            </div>
            {q.discountCents > 0 && (
              <div className="flex justify-between text-good">
                <dt>Discount</dt>
                <dd className="font-semibold">−{money(q.discountCents)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Shipping</dt>
              <dd className="font-semibold">{q.shippingCents ? money(q.shippingCents) : q.needsShipping ? 'Free' : 'None (digital)'}</dd>
            </div>
            <div className="flex justify-between pt-1 text-lg">
              <dt className="font-bold">Total</dt>
              <dd className="font-extrabold">{money(q.totalCents)}</dd>
            </div>
          </dl>
          {q.sellers.length > 1 && <p className="hint">You're buying from {q.sellers.length} artists, so you'll get one order from each.</p>}
          <ErrorBox error={pay.error} />
          <button className="btn btn-primary mt-4 h-12 w-full text-base" disabled={pay.isPending}>
            {pay.isPending ? 'Placing order…' : `Pay ${money(q.totalCents)}`}
          </button>
          <p className="mt-3 text-center text-xs text-muted">
            By paying you agree to the{' '}
            <Link href="/legal/terms" className="link" target="_blank">
              Terms
            </Link>{' '}
            and{' '}
            <Link href="/legal/refunds" className="link" target="_blank">
              refund policy
            </Link>
            .
          </p>
        </div>
      </aside>
      {dialog}
    </form>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Checkout />
    </Suspense>
  );
}
