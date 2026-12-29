'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Filters, ListView, PageHeader, SearchField, StatusPill, TableCard, useDebounced, useList } from '@/components/admin';
import { Box, Check, Close, Home, Menu, Rotate, Truck } from '@/components/icons';
import { Tabs } from '@/components/ui';
import { date, money, orderStatus } from '@/lib/format';

interface OrderRow {
  id: string;
  number: number;
  status: string;
  totalCents: number;
  createdAt: string;
  buyer: { username: string } | null;
  seller: { username: string } | null;
  items: { artworkTitle: string; listingName: string }[];
  transfer: { status: string } | null;
}

const TABS = [
  { value: '', label: 'All', icon: Menu },
  { value: 'PAID', label: 'To ship', icon: Box },
  { value: 'SHIPPED', label: 'Shipped', icon: Truck },
  { value: 'DELIVERED', label: 'Delivered', icon: Home },
  { value: 'COMPLETED', label: 'Confirmed', icon: Check },
  { value: 'CANCELLED', label: 'Cancelled', icon: Close },
  { value: 'REFUNDED', label: 'Refunded', icon: Rotate },
];

export default function OrdersPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const term = useDebounced(search);
  const q = useList<OrderRow>('orders', '/admin/orders', { q: term, status });
  return (
    <div>
      <PageHeader title="Orders" />
      <Tabs tabs={TABS} value={status} onChange={setStatus} />
      <Filters>
        <SearchField label="Search orders" placeholder="Order number, artwork or email" value={search} onChange={setSearch} />
      </Filters>
      <ListView query={q}>
        {(rows) => (
          <TableCard empty={rows.length === 0}>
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
              {rows.map((o) => (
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
                    <StatusPill status={o.status} label={orderStatus(o)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableCard>
        )}
      </ListView>
    </div>
  );
}
