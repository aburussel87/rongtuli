'use client';
import { MapLink } from '@/features/address/map-link';
import Link from 'next/link';
import { Avatar } from '@/components/ui';
import { date, money } from '@/lib/format';
import { ReceiptLink } from '@/features/receipts/receipt-link';
import type { Order } from '@/lib/types';
import type { OrderSide } from './use-order';

/** The other party, the money, and where it ships to. */
export function OrderSidebar({ o, as }: { o: Order; as: OrderSide }) {
  const other = as === 'buyer' ? o.seller : o.buyer;
  return (
    <aside className="min-w-0 space-y-6">
      {other && (
        <section className="card flex items-center gap-3 p-5">
          <Avatar name={other.displayName} username={other.username} url={other.avatarUrl} size={44} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{other.displayName}</p>
            <p className="text-sm text-muted">{as === 'buyer' ? 'Artist' : 'Buyer'}</p>
          </div>
          <Link href={`/@${other.username}`} className="btn btn-soft btn-sm">
            Profile
          </Link>
        </section>
      )}
      <section className="card p-5">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Items</dt>
            <dd className="font-semibold">{money(o.subtotalCents)}</dd>
          </div>
          {o.discountCents > 0 && as === 'buyer' && (
            <div className="flex justify-between text-good">
              <dt>Discount</dt>
              <dd>−{money(o.discountCents)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted">Shipping</dt>
            <dd className="font-semibold">{money(o.shippingCents)}</dd>
          </div>
          {as === 'buyer' && o.buyerFeeCents > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted">Fees</dt>
              <dd className="font-semibold">{money(o.buyerFeeCents)}</dd>
            </div>
          )}
          {as === 'buyer' ? (
            <div className="flex justify-between border-t border-line pt-2 text-base">
              <dt className="font-bold">Total paid</dt>
              <dd className="font-extrabold">{money(o.totalCents)}</dd>
            </div>
          ) : (
            <>
              {!!o.platformFeeCents && (
                <div className="flex justify-between">
                  <dt className="text-muted">Fees</dt>
                  <dd className="font-semibold">−{money(o.platformFeeCents)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-bold">You earn</dt>
                <dd className="font-extrabold">{money(o.payoutCents ?? 0)}</dd>
              </div>
            </>
          )}
          {o.refundCents ? (
            <div className="flex justify-between text-bad">
              <dt>Refunded</dt>
              <dd>{money(o.refundCents)}</dd>
            </div>
          ) : null}
        </dl>
        <ReceiptLink kind="order" id={o.id} />
      </section>
      {o.shipName && (
        <section className="card p-5 text-sm">
          <h2 className="mb-2 font-bold">Shipping to</h2>
          <p>{o.shipName}</p>
          <p className="text-ink-2">{o.shipStreet}</p>
          <p className="text-ink-2">
            {o.shipCity} {o.shipPostcode}
          </p>
          <p className="text-ink-2">{o.shipCountry}</p>
          <MapLink place={o.shipPlace} />
          {o.trackingNumber && (
            <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2">
              {o.carrier} · <span className="font-mono">{o.trackingNumber}</span>
              {o.shippedAt && <span className="block text-xs text-muted">Shipped {date(o.shippedAt)}</span>}
            </p>
          )}
        </section>
      )}
      {as === 'seller' && (
        <p className="px-1 text-xs text-muted">
          Contact email: {o.contactEmail}. Use it only for this order.
        </p>
      )}
    </aside>
  );
}
