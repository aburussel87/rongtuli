'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { api, ApiError, post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { useMyPlaces } from '@/features/address/use-places';
import type { Quote, ShippingAddress } from './types';

/** Prices the order (cart, or one listing for "Buy now"), applies a discount code and pays. */
export function useCheckout() {
  const params = useSearchParams();
  const listing = params.get('listing');
  const router = useRouter();
  const qc = useQueryClient();
  const { me, loading } = useMe();
  const items = useMemo(() => (listing ? [{ listingId: listing, quantity: 1 }] : undefined), [listing]);
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState<string | undefined>();
  const [email, setEmail] = useState('');
  const [ship, setShip] = useState<ShippingAddress>({ name: '', place: null });

  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=${encodeURIComponent(`/checkout${listing ? `?listing=${listing}` : ''}`)}`);
    if (me && !email) {
      setEmail(me.email);
      setShip((s) => ({ ...s, name: s.name || me.displayName }));
    }
  }, [loading, me, router, listing, email]);

  // Starts with the address of the last order.
  const mine = useMyPlaces(!!me);
  useEffect(() => {
    if (mine.data?.to) setShip((s) => (s.place ? s : { name: mine.data.to!.name, place: mine.data.to!.place }));
  }, [mine.data]);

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
      api<{ orders: { id: string; code: string }[] }>('/checkout', {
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
      void qc.invalidateQueries({ queryKey: ['my-places'] });
      // Buying from the cart empties it: update the header badge now rather than after a refetch.
      if (!listing) qc.setQueryData(['counts'], (old: { cart: number } | undefined) => (old ? { ...old, cart: 0 } : old));
      void qc.invalidateQueries({ queryKey: ['cart'] });
      void qc.invalidateQueries({ queryKey: ['counts'] });
      void qc.invalidateQueries({ queryKey: ['orders'] });
      router.replace(`/checkout/success?orders=${r.orders.map((o) => `${o.id}:${o.code}`).join(',')}`);
    },
  });

  return { loading, quote, code, setCode, codeError, codeMsg, setCodeMsg, setApplied, email, setEmail, ship, setShip, pay };
}

export type CheckoutState = ReturnType<typeof useCheckout>;
