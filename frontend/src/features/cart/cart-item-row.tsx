'use client';
import Link from 'next/link';
import { Trash } from '@/components/icons';
import { money } from '@/lib/format';
import type { CartItem } from './types';

export function CartItemRow({ item: i, onQuantity, onRemove }: { item: CartItem; onQuantity: (quantity: number) => void; onRemove: () => void }) {
  return (
    <li className={`card flex min-w-0 gap-4 p-3 sm:p-4 ${i.available ? '' : 'opacity-70'}`}>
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
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {i.type === 'PRINT' && i.available && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted">Qty</span>
              <select
                className="field h-9 w-20 py-0"
                value={i.quantity}
                onChange={(e) => onQuantity(Number(e.target.value))}
              >
                {Array.from({ length: Math.min(10, i.remaining ?? 10) }, (_, n) => n + 1).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
          <button className="btn btn-ghost btn-sm text-bad" onClick={onRemove} aria-label={`Remove ${i.artwork.title}`}>
            <Trash size={15} /> Remove
          </button>
        </div>
      </div>
    </li>
  );
}
