'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Filters, PageHeader, Pager, Select, StatusPill, TableCard, useDebounced, useList } from '@/components/admin';
import { ErrorBox, PageLoader } from '@/components/ui';
import { date, money } from '@/lib/format';

interface OrderRow {
  id: string;
  number: number;
  status: string;
  totalCents: number;
  createdAt: string;
  buyer: { username: string } | null;
  seller: { username: string } | null;
  items: { artworkTitle: string; listingName: string }[];
}

export default function OrdersPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const term = useDebounced(search);
  const q = useList<OrderRow>('orders', '/admin/orders', { q: term, status });
  return (
    <div>
      <PageHeader title="Orders" />
      <Filters>
        <input className="field sm:w-72" placeholder="Order number or @username" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders" />
        <Select
          label="Status"
          value={status}
          onChange={setStatus}
          options={[['', 'Any status'], ['PAID', 'Paid, not shipped'], ['SHIPPED', 'Shipped'], ['DELIVERED', 'Delivered'], ['COMPLETED', 'Completed'], ['CANCELLED', 'Cancelled'], ['REFUNDED', 'Refunded']]}
        />
      </Filters>
      <ErrorBox error={q.error} />
      {q.isLoading ? (
        <PageLoader />
      ) : (
        q.data && (
          <>
            <TableCard empty={q.data.data.length === 0}>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Buyer</th>
                  <th>Seller</th>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.data.map((o) => (
                  <tr key={o.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => router.push(`/orders/${o.id}`)}>
                    <td className="main">
                      <Link href={`/orders/${o.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                        #{o.number} · {o.items[0]?.artworkTitle}
                      </Link>
                      <span className="block text-xs font-normal text-muted">
                        {o.items[0]?.listingName}
                        {o.items.length > 1 ? ` + ${o.items.length - 1} more` : ''}
                      </span>
                    </td>
                    <td data-label="Buyer">@{o.buyer?.username ?? '—'}</td>
                    <td data-label="Seller">@{o.seller?.username ?? '—'}</td>
                    <td data-label="Date">{date(o.createdAt)}</td>
                    <td data-label="Total" className="font-semibold">
                      {money(o.totalCents)}
                    </td>
                    <td className="actions">
                      <StatusPill status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableCard>
            <Pager page={q.page} totalPages={q.data.meta.totalPages} total={q.data.meta.total} setPage={q.setPage} />
          </>
        )
      )}
    </div>
  );
}
