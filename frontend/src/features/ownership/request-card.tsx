'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { KeyIcon } from '@/components/icons';
import { Picture } from '@/components/picture';
import { Busy } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { api, get, post } from '@/lib/api';
import { money, toPaisa } from '@/lib/money';
import { useToast } from '@/lib/toast';
import type { OwnershipRequest } from './types';

function words(r: OwnershipRequest): string {
  const owner = r.side === 'owner';
  const name = r.buyer.displayName;
  if (r.status === 'PAID') return owner ? `Paid by ${name}. Hand it over on the order’s page.` : 'You paid. The seller hands it over now.';
  if (r.status === 'DECLINED') return owner ? 'You said no.' : 'The owner doesn’t want to sell it right now.';
  if (r.status === 'WITHDRAWN') return owner ? `${name} no longer asks for it.` : 'You took your request back.';
  if (!r.available) return 'It can’t be bought right now.';
  if (r.status === 'PRICED') return owner ? `You offered it for ${money(r.priceCents)}. Only ${name} sees this price.` : `Yours for ${money(r.priceCents)}. Only you see this price.`;
  if (owner) return r.priceCents ? `It’s for sale at ${money(r.priceCents)}. You can name another price for ${name}.` : `Name a price for ${name}. Nobody else sees it.`;
  return r.priceCents ? `It’s for sale at ${money(r.priceCents)}. The owner may answer with another price.` : 'Waiting for the owner’s price.';
}

/** "I would like to own this", in a chat, with the answer and the next step. It follows every change by itself. */
export function RequestCard({ id }: { id: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const { gate, dialog } = useAdultGate();
  const [price, setPrice] = useState<string | null>(null);
  const key = ['ownership', 'request', id];
  const { data: r } = useQuery({ queryKey: key, queryFn: () => get<OwnershipRequest>(`/ownership-requests/${id}`), retry: false });
  const act = useMutation({
    mutationFn: (what: 'decline' | 'withdraw' | { priceCents: number }) => (typeof what === 'string' ? post<OwnershipRequest>(`/ownership-requests/${id}/${what}`) : api<OwnershipRequest>(`/ownership-requests/${id}/price`, { method: 'PUT', body: what })),
    onSuccess: (next) => {
      qc.setQueryData(key, next);
      setPrice(null);
    },
    onError: (e) => toast(e.message, { tone: 'bad' }),
  });
  if (!r) return null;
  const open = r.status === 'OPEN' || r.status === 'PRICED';
  const paisa = price === null ? undefined : toPaisa(price);
  return (
    <div className="relative z-[1] mt-1 w-64 max-w-full rounded-2xl bg-surface p-3 text-left text-sm text-ink shadow-sm sm:w-72">
      <Link href={`/art/${r.artwork.slug}`} className="flex items-center gap-3">
        <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-2">{r.artwork.imageUrl && <Picture src={r.artwork.imageUrl} alt="" className="h-full w-full object-cover" />}</span>
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-xs font-bold text-primary">
            <KeyIcon size={14} /> Ownership
          </span>
          <span className="block truncate font-bold">{r.artwork.title}</span>
        </span>
      </Link>
      <p className="mt-2 text-ink-2" aria-live="polite">
        {words(r)}
      </p>
      {r.side === 'owner' && open && r.available && price !== null && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (paisa === undefined || paisa < 1000) return toast('Enter a price of at least ৳10', { tone: 'bad' });
            act.mutate({ priceCents: paisa });
          }}
        >
          <input className="field min-w-0 flex-1" inputMode="decimal" autoFocus aria-label="Price in taka" placeholder="৳" value={price} onChange={(e) => setPrice(e.target.value)} />
          <button className="btn btn-primary btn-sm" disabled={act.isPending}>
            <Busy on={act.isPending}>Send price</Busy>
          </button>
        </form>
      )}
      <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
        {r.side === 'buyer' && r.listingId && (
          <button className="btn btn-primary btn-sm" onClick={() => gate(() => router.push(`/checkout?listing=${r.listingId}`))}>
            Buy for {money(r.priceCents)}
          </button>
        )}
        {r.side === 'owner' && open && r.available && price === null && (
          <button className="btn btn-primary btn-sm" onClick={() => setPrice(r.priceCents ? String(r.priceCents / 100) : '')}>
            {r.status === 'PRICED' ? 'Change the price' : 'Name a price'}
          </button>
        )}
        {open && (
          <button className="btn btn-ghost btn-sm" disabled={act.isPending} onClick={() => act.mutate(r.side === 'owner' ? 'decline' : 'withdraw')}>
            {r.side === 'owner' ? 'Say no' : 'Take back'}
          </button>
        )}
        {r.order && (
          <Link href={r.side === 'owner' ? `/studio/orders/${r.order.id}` : `/orders/${r.order.id}`} className="btn btn-soft btn-sm">
            Order #{r.order.number}
          </Link>
        )}
      </div>
      {dialog}
    </div>
  );
}
