'use client';
import { money } from '@/lib/format';
import type { CartData } from './types';

export function CartSummary({ data, onCheckout }: { data: CartData; onCheckout: () => void }) {
  const anyAvailable = data.items.some((i) => i.available);
  return (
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
        <button className="btn btn-primary mt-4 h-12 w-full text-base" disabled={!anyAvailable} onClick={onCheckout}>
          Checkout
        </button>
        {!anyAvailable && <p className="mt-2 text-center text-xs text-bad">Remove unavailable items to continue.</p>}
      </div>
    </aside>
  );
}
