'use client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ORDER_TONE } from '@/components/order-view';
import { Empty, ErrorBox, PageLoader, Tabs } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { date, money, ORDER_STATUS_LABEL } from '@/lib/format';
import type { Order, Paginated } from '@/lib/types';

type Filter = '' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';

export default function StudioOrders() {
  const router = useRouter();
  const [status, setStatus] = useState<Filter>('');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setTerm(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);
  const q = useQuery({
    queryKey: ['orders', 'sales', status, term, page],
    queryFn: () => get<Paginated<Order>>(`/studio/orders${qs({ status, q: term, page, limit: 20 })}`),
    placeholderData: keepPreviousData,
  });

  return (
    <div>
      <h1 className="h1 mb-5">Orders</h1>
      <Tabs
        tabs={[
          { value: '' as Filter, label: 'All' },
          { value: 'PAID', label: 'To ship' },
          { value: 'SHIPPED', label: 'Shipped' },
          { value: 'DELIVERED', label: 'Delivered' },
          { value: 'COMPLETED', label: 'Paid out' },
          { value: 'CANCELLED', label: 'Cancelled' },
        ]}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
      />
      <input className="field mb-4 max-w-sm" placeholder="Search by order number or buyer" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders" />
      <ErrorBox error={q.error} />
      {q.isLoading && <PageLoader />}
      {q.data && q.data.data.length === 0 && <Empty title="No orders here" body="Orders matching this filter will show up here." />}
      {q.data && q.data.data.length > 0 && (
        <div className="card stack-wrap p-2 sm:p-4">
          <table className="tbl stack">
            <thead>
              <tr>
                <th>Order</th>
                <th>Buyer</th>
                <th>Date</th>
                <th>You earn</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {q.data.data.map((o) => (
                <tr key={o.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => router.push(`/studio/orders/${o.id}`)}>
                  <td className="main">
                    <Link href={`/studio/orders/${o.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                      #{o.number} · {o.items[0]?.artworkTitle}
                    </Link>
                    <span className="block text-xs font-normal text-muted">
                      {o.items[0]?.listingName}
                      {o.items.length > 1 ? ` + ${o.items.length - 1} more` : ''}
                    </span>
                  </td>
                  <td data-label="Buyer">{o.buyer?.displayName ?? '—'}</td>
                  <td data-label="Date">{date(o.createdAt)}</td>
                  <td data-label="You earn" className="font-semibold">
                    {money(o.payoutCents ?? o.totalCents)}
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
      {q.data && q.data.meta.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-sm">
          <button className="btn btn-soft btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span className="text-muted">
            Page {page} of {q.data.meta.totalPages}
          </span>
          <button className="btn btn-soft btn-sm" disabled={page >= q.data.meta.totalPages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
