'use client';
import type { Order } from '@/lib/types';
import type { OrderSide, OrderState } from './use-order';
import { Busy } from '@/components/ui';

export function OrderActions({ o, as, order }: { o: Order; as: OrderSide; order: OrderState }) {
  const { act, setModal } = order;
  const physical = o.items.some((i) => i.type !== 'DIGITAL');
  const hasActions = (as === 'seller' && o.status === 'PAID') || (as === 'buyer' && o.status === 'SHIPPED') || o.canReview || o.canDispute;
  if (!hasActions) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {as === 'seller' && o.status === 'PAID' && physical && (
        <button className="btn btn-primary" onClick={() => setModal('ship')}>
          Mark as shipped
        </button>
      )}
      {as === 'buyer' && o.status === 'SHIPPED' && (
        <button className="btn btn-primary" disabled={act.isPending} onClick={() => act.mutate({ path: 'received' })}>
          <Busy on={act.isPending}>
            I've received it
          </Busy>
        </button>
      )}
      {o.canReview && (
        <button className="btn btn-soft" onClick={() => setModal('review')}>
          Leave a review
        </button>
      )}
      {as === 'seller' && o.status === 'PAID' && (
        <button className="btn btn-ghost text-bad" onClick={() => setModal('cancel')}>
          Cancel and refund
        </button>
      )}
      {o.canDispute && (
        <button className="btn btn-ghost" onClick={() => setModal('dispute')}>
          Problem with this order?
        </button>
      )}
    </div>
  );
}
