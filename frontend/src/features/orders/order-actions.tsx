'use client';
import { Busy } from '@/components/ui';
import type { Order } from '@/lib/types';
import type { OrderState } from './use-order';

/** Every button this viewer has right now. The API says which ones. */
export function OrderActions({ o, order }: { o: Order; order: OrderState }) {
  const { act, setModal } = order;
  if (!(o.canShip || o.canCancel || o.canMarkDelivered || o.canConfirm || o.canReview || o.canDispute)) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {o.canConfirm && (
        <button className="btn btn-good" onClick={() => setModal('confirm')}>
          {o.status === 'SHIPPED' ? 'It arrived, all good' : 'Confirm, all good'}
        </button>
      )}
      {o.canShip && (
        <button className="btn btn-primary" onClick={() => setModal('ship')}>
          Mark as shipped
        </button>
      )}
      {o.canMarkDelivered && (
        <button className={`btn ${o.canShip ? 'btn-soft' : 'btn-primary'}`} disabled={act.isPending} onClick={() => act.mutate({ path: 'delivered' })}>
          <Busy on={act.isPending && act.variables.path === 'delivered'}>Mark as delivered</Busy>
        </button>
      )}
      {o.canReview && (
        <button className="btn btn-soft" onClick={() => setModal('review')}>
          Leave a review
        </button>
      )}
      {o.canCancel && (
        <button className="btn btn-ghost text-bad" onClick={() => setModal('cancel')}>
          Cancel and refund
        </button>
      )}
      {o.canDispute && (
        <button className="btn btn-ghost" onClick={() => setModal('dispute')}>
          Problem? Open a case
        </button>
      )}
    </div>
  );
}
