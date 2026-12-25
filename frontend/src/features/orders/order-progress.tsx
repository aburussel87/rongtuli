'use client';
import type { OrderStatus } from '@/lib/types';

const STEPS = ['PAID', 'SHIPPED', 'DELIVERED', 'COMPLETED'] as const;
const LABELS = ['Paid and held', 'Shipped', 'Delivered', 'Confirmed'];

/** Paid → Shipped → Delivered → Confirmed. Nothing for cancelled or refunded orders. */
export function OrderProgress({ status }: { status: OrderStatus }) {
  const stepIndex = STEPS.indexOf(status as (typeof STEPS)[number]);
  if (stepIndex < 0) return null;
  return (
    <ol className="mt-5 flex gap-2">
      {LABELS.map((s, i) => (
        <li key={s} className="min-w-0 flex-1">
          <div className={`h-1.5 rounded-full ${i <= stepIndex ? 'bg-primary' : 'bg-surface-2'}`} />
          <p className={`mt-1.5 text-xs ${i === stepIndex ? 'font-bold' : 'text-muted'}`}>{s}</p>
        </li>
      ))}
    </ol>
  );
}
