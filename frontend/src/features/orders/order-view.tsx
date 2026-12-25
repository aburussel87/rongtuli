'use client';
import { BackLink, ErrorBox, PageLoader, Stars } from '@/components/ui';
import { SupportCases } from '@/features/disputes/support-cases';
import { BUYER_ORDER_STATUS, date, ORDER_STATUS_LABEL } from '@/lib/format';
import { OrderActions } from './order-actions';
import { OrderProtect } from './order-protect';
import { OrderDialogs } from './order-dialogs';
import { OrderItems } from './order-items';
import { OrderProgress } from './order-progress';
import { OrderSidebar } from './order-sidebar';
import { ORDER_TONE } from './order-status';
import { useOrder } from './use-order';

/** One order, seen by the buyer (/orders/:id) or the seller (/studio/orders/:id). */
export function OrderView({ id, as }: { id: string; as: 'buyer' | 'seller' }) {
  const order = useOrder(id);
  const { query: q, act } = order;

  if (q.isLoading) return <PageLoader />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const o = q.data;
  const physical = o.items.some((i) => i.type !== 'DIGITAL');
  const label = as === 'buyer' ? BUYER_ORDER_STATUS[o.status] : ORDER_STATUS_LABEL[o.status];

  return (
    <div>
      <BackLink href={as === 'buyer' ? '/orders' : '/studio/orders'}>{as === 'buyer' ? 'My orders' : 'Orders'}</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="h1">Order #{o.number}</h1>
          <p className="mt-1 text-sm text-muted">Placed {date(o.createdAt)}</p>
        </div>
        <span className={`pill ${ORDER_TONE[o.status]}`}>{label}</span>
      </div>

      {physical && <OrderProgress status={o.status} />}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <OrderItems o={o} as={as} />
          <OrderProtect o={o} as={as} />
          <OrderActions o={o} order={order} />
          <ErrorBox error={act.error} />

          {o.reviews[0] && (
            <section className="card p-5">
              <h2 className="mb-2 text-sm font-bold">Review</h2>
              <Stars rating={o.reviews[0].rating} />
              <p className="mt-1 text-sm text-ink-2">{o.reviews[0].body}</p>
            </section>
          )}
          <SupportCases disputes={o.disputes} />
        </div>

        <OrderSidebar o={o} as={as} />
      </div>

      <OrderDialogs orderId={o.id} as={as} order={order} />
    </div>
  );
}
