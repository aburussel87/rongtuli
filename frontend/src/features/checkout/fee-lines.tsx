import { PriceTag } from '@/components/price-tag';
import { money } from '@/lib/format';
import { cost } from '@/lib/pricing';
import type { Fees, Quote } from './types';

/** The fees the buyer pays, each on its own line, with what they usually are crossed out. Nothing while there are none. */
export function FeeLines({ q }: { q: Quote }) {
  const line = (label: string, key: keyof Fees) =>
    [label, cost(q.sellers.reduce((n, s) => n + s.fees[key], 0), q.sellers.reduce((n, s) => n + (s.usualFees?.[key] ?? 0), 0))] as const;
  return [line('Tulio Protect fee', 'buyerProtectCents'), line('Payment fee', 'buyerPaymentCents')]
    .filter(([, fee]) => fee.now > 0 || fee.was > 0)
    .map(([label, fee]) => (
      <div key={label} className="flex justify-between gap-4">
        <dt className="text-muted">{label}</dt>
        <dd className="font-semibold">
          <PriceTag cost={fee} show={money} />
        </dd>
      </div>
    ));
}
