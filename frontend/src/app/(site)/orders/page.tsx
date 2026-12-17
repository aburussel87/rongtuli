'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ORDER_TONE } from '@/components/order-view';
import { RequireLogin } from '@/components/require-login';
import { Empty, ErrorBox, PageLoader } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { BUYER_ORDER_STATUS, date, money } from '@/lib/format';
import type { Order, Paginated } from '@/lib/types';

function Orders() {
  const q = useInfiniteQuery({
    queryKey: ['orders', 'mine'],
    queryFn: ({ pageParam }) => get<Paginated<Order>>(`/orders${qs({ page: pageParam, limit: 20 })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });
  const orders = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading) return <PageLoader />;
  return (
    <div>
      <h1 className="h1 mb-5">My orders</h1>
      <ErrorBox error={q.error} />
      {orders.length === 0 && <Empty title="No orders yet" body="Art you buy will show up here, with tracking and downloads." action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />}
      <ul className="space-y-3">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="card flex min-w-0 items-center gap-4 p-3 transition hover:-translate-y-0.5 sm:p-4">
              <div className="flex shrink-0 -space-x-6">
                {o.items.slice(0, 3).map((i) => (
                  <div key={i.id} className="h-16 w-16 overflow-hidden rounded-2xl bg-surface-2 ring-2 ring-surface">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
                  </div>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">
                  {o.items[0]?.artworkTitle}
                  {o.items.length > 1 ? ` + ${o.items.length - 1} more` : ''}
                </p>
                <p className="truncate text-sm text-muted">
                  #{o.number} · {o.seller?.displayName ?? 'Artist'} · {date(o.createdAt)}
                </p>
                <p className="text-sm font-semibold sm:hidden">{money(o.totalCents)}</p>
              </div>
              <p className="hidden shrink-0 font-bold sm:block">{money(o.totalCents)}</p>
              <span className={`pill shrink-0 ${ORDER_TONE[o.status]}`}>{BUYER_ORDER_STATUS[o.status]}</span>
            </Link>
          </li>
        ))}
      </ul>
      {q.hasNextPage && (
        <div className="mt-6 text-center">
          <button className="btn btn-soft" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            Show more
          </button>
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <RequireLogin>
      <Orders />
    </RequireLogin>
  );
}
