'use client';
import { Picture } from '@/components/picture';
import Link from 'next/link';
import { Busy, ErrorBox } from '@/components/ui';
import { money } from '@/lib/format';
import { FeeLines } from './fee-lines';
import { ProtectNote } from '@/features/protect/protect-note';
import type { Quote } from './types';
import type { CheckoutState } from './use-checkout';

/** The right-hand column: items, discount code, totals and the Pay button. */
export function CheckoutSummary({ q, checkout }: { q: Quote; checkout: CheckoutState }) {
  const { code, setCode, codeMsg, setCodeMsg, setApplied, pay } = checkout;
  return (
    <aside className="min-w-0">
      <div className="card sticky top-6 p-5">
        <h2 className="h2 mb-4">Order summary</h2>
        <ul className="space-y-3">
          {q.items.map((i) => (
            <li key={i.listingId} className="flex min-w-0 gap-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                {i.artwork.imageUrl && <Picture src={i.artwork.imageUrl} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-bold">{i.artwork.title}</p>
                <p className="truncate text-muted">
                  {i.name}
                  {i.quantity > 1 ? ` × ${i.quantity}` : ''}
                </p>
                <p className="truncate text-xs text-muted">by {i.artist.displayName}</p>
                {i.ownership && <p className="mt-0.5 text-xs font-semibold text-primary">You become its only owner</p>}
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
          <FeeLines q={q} />
          <div className="flex justify-between pt-1 text-lg">
            <dt className="font-bold">Total</dt>
            <dd className="font-extrabold">{money(q.totalCents)}</dd>
          </div>
        </dl>
        {q.sellers.length > 1 && <p className="hint">You'll get {q.sellers.length} orders: one for each artist, and one for each digital original.</p>}
        <ProtectNote className="mt-4">{q.items.every((i) => i.ownership) ? 'We hold your payment until the ownership is yours and you confirm it.' : 'We hold your payment until you confirm that everything arrived as agreed.'}</ProtectNote>
        <div className="mt-3 empty:hidden">
          <ErrorBox error={pay.error} />
        </div>
        <button className="btn btn-primary mt-4 h-12 w-full text-base" disabled={pay.isPending}>
          <Busy on={pay.isPending} label="Placing order…">
            {`Pay ${money(q.totalCents)}`}
          </Busy>
        </button>
        <p className="mt-3 text-center text-xs text-muted">
          By paying you agree to the{' '}
          <Link href="/legal/terms" className="link" target="_blank">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/legal/refunds" className="link" target="_blank">
            refund rules
          </Link>
          .
        </p>
      </div>
    </aside>
  );
}
