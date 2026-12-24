'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ORDER_TONE } from '@/features/orders/order-status';
import { date, money, ORDER_STATUS_LABEL } from '@/lib/format';
import type { StudioSummary } from './types';

export function RecentOrders({ orders }: { orders: StudioSummary['recentOrders'] }) {
  const router = useRouter();
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="h2">Recent orders</h2>
        <Link href="/studio/orders" className="link text-sm">
          See all
        </Link>
      </div>
      {orders.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">No orders yet. When someone buys your work it appears here.</p>
      ) : (
        <div className="stack-wrap">
          <table className="tbl stack">
            <thead>
              <tr>
                <th>Item</th>
                <th>Buyer</th>
                <th>Date</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => router.push(`/studio/orders/${o.id}`)}>
                  <td className="main">
                    <Link href={`/studio/orders/${o.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                      {o.items[0]?.artworkTitle}
                    </Link>
                    <span className="block text-xs font-normal text-muted">
                      {o.items[0]?.listingName}
                      {o.items.length > 1 ? ` + ${o.items.length - 1} more` : ''}
                    </span>
                  </td>
                  <td data-label="Buyer">{o.buyer?.displayName ?? '—'}</td>
                  <td data-label="Date">{date(o.createdAt)}</td>
                  <td data-label="Total" className="font-semibold">
                    {money(o.totalCents)}
                  </td>
                  <td className="actions">
                    <span className={`pill ${ORDER_TONE[o.status]}`}>{ORDER_STATUS_LABEL[o.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
