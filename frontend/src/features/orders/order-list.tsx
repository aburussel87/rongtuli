'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { AllReceipts } from '@/features/receipts/receipt-link';
import { PageHeader } from '@/components/layout/page-header';
import { Picture } from '@/components/picture';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Empty, ErrorBox, LoadMore } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { date, money, orderStatus } from '@/lib/format';
import { nextPage } from '@/lib/pagination';
import type { Order, Paginated } from '@/lib/types';
import { ORDER_TONE } from './order-status';

export function OrderList() {
  const q = useInfiniteQuery({
    queryKey: ['orders', 'mine'],
    queryFn: ({ pageParam }) => get<Paginated<Order>>(`/orders${qs({ page: pageParam, limit: 20 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const orders = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading) return <PageSkeleton />;
  return (
    <div>
      <PageHeader title="My orders" note="Everything you bought, and where it is now." action={<AllReceipts />} />
      <ErrorBox error={q.error} />
      {orders.length === 0 && <Empty title="No orders yet" body="Art you buy will show up here, from paying to having it." action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />}
      <ul className="space-y-3">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="card flex min-w-0 items-center gap-4 p-3 transition hover:-translate-y-0.5 sm:p-4">
              <div className="flex shrink-0 -space-x-6">
                {o.items.slice(0, 3).map((i) => (
                  <div key={i.id} className="h-16 w-16 overflow-hidden rounded-2xl bg-surface-2 ring-2 ring-surface">
                    {i.imageUrl && <Picture src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
                  </div>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">
                  {o.items[0]?.artworkTitle}
                  {o.items.length > 1 ? ` + ${o.items.length - 1} more` : ''}
                </p>
                <p className="truncate text-sm text-muted">
                  {o.code} · {o.seller?.displayName ?? 'Artist'} · {date(o.createdAt)}
                </p>
                <p className="text-sm font-semibold sm:hidden">{money(o.totalCents)}</p>
              </div>
              <p className="hidden shrink-0 font-bold sm:block">{money(o.totalCents)}</p>
              <span className={`pill shrink-0 ${ORDER_TONE[o.status]}`}>{orderStatus(o, 'buyer')}</span>
            </Link>
          </li>
        ))}
      </ul>
      <LoadMore query={q} />
    </div>
  );
}
