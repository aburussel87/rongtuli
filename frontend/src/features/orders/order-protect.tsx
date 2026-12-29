'use client';
import { ProtectNote } from '@/features/protect/protect-note';
import { date } from '@/lib/format';
import type { Order } from '@/lib/types';
import type { OrderSide } from './use-order';

/** Where the buyer's money is right now. Nothing once it is released or refunded. */
export function OrderProtect({ o, as }: { o: Order; as: OrderSide }) {
  if (!['PAID', 'SHIPPED', 'DELIVERED'].includes(o.status)) return null;
  if (o.disputes.some((d) => d.status === 'OPEN')) return <ProtectNote>The payment stays held until the open case is decided.</ProtectNote>;
  const silent = o.autoConfirmAt ? ` Without an answer it counts as confirmed on ${date(o.autoConfirmAt)}.` : '';
  return (
    <ProtectNote>
      {as === 'buyer'
        ? `We hold your payment until you confirm that everything is as agreed.${silent}`
        : o.status === 'DELIVERED'
          ? `The payment is released to you when the buyer confirms.${silent}`
          : o.transfer
            ? 'The buyer has paid and we hold the money. It is released to you after you hand over the ownership and the buyer confirms.'
            : 'The buyer has paid and we hold the money. Mark the order as delivered when it arrives; it is released to you when the buyer confirms.'}
    </ProtectNote>
  );
}
