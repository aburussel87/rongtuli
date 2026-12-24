'use client';
import Link from 'next/link';
import { Download } from '@/components/icons';
import { money } from '@/lib/format';
import type { Order } from '@/lib/types';
import type { OrderSide } from './use-order';

export function OrderItems({ o, as }: { o: Order; as: OrderSide }) {
  return (
    <section className="card p-4 sm:p-5">
      <ul className="divide-y divide-line">
        {o.items.map((i) => (
          <li key={i.id} className="flex min-w-0 gap-4 py-3 first:pt-0 last:pb-0">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              {i.artworkSlug ? (
                <Link href={`/art/${i.artworkSlug}`} className="block truncate font-bold hover:underline">
                  {i.artworkTitle}
                </Link>
              ) : (
                <p className="truncate font-bold">{i.artworkTitle}</p>
              )}
              <p className="truncate text-sm text-muted">
                {i.listingName}
                {i.quantity > 1 ? ` × ${i.quantity}` : ''}
              </p>
              <p className="text-sm font-semibold">{money(i.unitPriceCents * i.quantity)}</p>
              {as === 'buyer' && i.type === 'DIGITAL' && i.artworkId && !['CANCELLED', 'REFUNDED'].includes(o.status) && (
                <a href={`/api/artworks/${i.artworkId}/download`} className="btn btn-primary btn-sm mt-2 max-w-full max-[359px]:px-3">
                  <Download size={15} /> Download full-size file
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
