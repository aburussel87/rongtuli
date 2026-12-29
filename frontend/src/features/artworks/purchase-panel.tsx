'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { post } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ArtworkDetail, Listing } from '@/lib/types';
import { AskToOwn } from '@/features/ownership/ask-to-own';
import { LearnLink } from '@/features/learn/learn-link';
import { SaveButton } from './save-button';
import { Busy } from '@/components/ui';

/** Pick a format, then buy it, add it to the cart, or save the artwork. */
export function PurchasePanel({ art, selected, onSelect }: { art: ArtworkDetail; selected: Listing | null; onSelect: (listingId: string) => void }) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const requireLogin = useRequireLogin();
  const { gate, dialog } = useAdultGate();
  const locked = !!art.original && selected?.type === 'DIGITAL';

  const addToCart = useMutation({
    mutationFn: (id: string) => post('/cart', { listingId: id, quantity: 1 }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['counts'] });
      void qc.invalidateQueries({ queryKey: ['cart'] });
      toast('Added to your cart', { link: '/cart', tone: 'good' });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });

  return (
    <>
      {art.listings.length > 0 ? (
        <>
          <h2 className="mb-2 mt-6 text-sm font-bold">Choose a format</h2>
          <div className="space-y-3" role="radiogroup" aria-label="Format">
            {art.listings.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={l.id === selected?.id}
                disabled={!l.available}
                onClick={() => onSelect(l.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left shadow-[var(--shadow-soft)] transition disabled:opacity-50 ${
                  l.id === selected?.id ? 'bg-primary-soft ring-2 ring-primary' : 'bg-surface ring-1 ring-line hover:ring-primary/50'
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{l.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {l.available ? (l.details ?? '') : art.original && l.type === 'DIGITAL' ? 'Sold: it has a new owner' : 'Sold out'}
                    {l.available && l.remaining !== null && l.type === 'PRINT' && ` · ${l.remaining} left`}
                  </span>
                </span>
                <span className="shrink-0 font-bold">{money(l.priceCents)}</span>
              </button>
            ))}
          </div>
          {selected && (
            <>
              <p className="mt-5">
                <span className="text-3xl font-extrabold">{money(selected.priceCents)}</span>{' '}
                <span className="text-sm text-muted">
                  {locked ? 'you become its only owner' : selected.type === 'DIGITAL' ? 'instant download after payment' : selected.shippingCents ? `+ ${money(selected.shippingCents)} shipping` : 'plus shipping at checkout'}
                </span>{' '}
                <LearnLink about={selected.type === 'DIGITAL' ? 'ownership' : 'delivery'} className="text-sm" />
              </p>
              {!art.isOwner && (
                <div className="mt-3 flex gap-2">
                  <button
                    className="btn btn-primary min-w-0 flex-1"
                    onClick={() => requireLogin(() => gate(() => router.push(`/checkout?listing=${selected.id}`)))}
                  >
                    Buy now
                  </button>
                  <button
                    className="btn btn-soft min-w-0 flex-1"
                    disabled={addToCart.isPending}
                    onClick={() => requireLogin(() => addToCart.mutate(selected.id))}
                  >
                    <Busy on={addToCart.isPending}>
                      Add to cart
                    </Busy>
                  </button>
                  <span className="flex items-center rounded-full bg-surface px-1.5 shadow-[var(--shadow-soft)]">
                    <SaveButton id={art.id} saved={art.saved} />
                  </span>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <div className="mt-6 flex items-center gap-3 rounded-2xl bg-surface p-4 text-sm text-ink-2 shadow-[var(--shadow-soft)]">
          <span className="flex-1">This piece isn't for sale.</span>
          <SaveButton id={art.id} saved={art.saved} />
        </div>
      )}
      {art.original && !art.original.isMine && !art.original.sold && !art.isOwner && <AskToOwn art={art} forSale={locked} />}
      {dialog}
    </>
  );
}
