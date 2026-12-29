'use client';
import { Skeleton } from '@/components/skeleton';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Box, Close, Home, Menu, Truck, Wallet } from '@/components/icons';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Empty, ErrorBox, Pagination, Tabs } from '@/components/ui';
import { ORDER_TONE } from '@/features/orders/order-status';
import { get, qs } from '@/lib/api';
import { date, money, orderStatus } from '@/lib/format';
import type { Order, Paginated } from '@/lib/types';

type Filter = '' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';

export function StudioOrders() {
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
      <h2 className="h2 mb-4">Orders</h2>
      <Tabs
        tabs={[
          { value: '' as Filter, label: 'All', icon: Menu },
          { value: 'PAID', label: 'To ship', icon: Box },
          { value: 'SHIPPED', label: 'Shipped', icon: Truck },
          { value: 'DELIVERED', label: 'Delivered', icon: Home },
          { value: 'COMPLETED', label: 'Confirmed', icon: Wallet },
          { value: 'CANCELLED', label: 'Cancelled', icon: Close },
        ]}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
      />
      <input className="field mb-4 max-w-sm" placeholder="Search by order number or buyer" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders" />
      <ErrorBox error={q.error} />
      {q.isLoading && <Skeleton of="table" />}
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
                      {o.code} · {o.items[0]?.artworkTitle}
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
                    <span className={`pill ${ORDER_TONE[o.status]}`}>{orderStatus(o, 'seller')}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {q.data && <Pagination page={page} totalPages={q.data.meta.totalPages} onChange={setPage} />}
    </div>
  );
}
