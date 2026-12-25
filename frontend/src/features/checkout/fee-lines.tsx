import { PriceTag } from '@/components/price-tag';
import { money } from '@/lib/format';
import type { Quote } from './types';

/** The fees the buyer pays, each on its own line. Nothing while there are none. */
export function FeeLines({ q }: { q: Quote }) {
  if (!q.feeCents)
    return q.regularFeeCents ? (
      <div className="flex justify-between">
        <dt className="text-muted">Fees</dt>
        <dd className="font-semibold">
          <PriceTag usual={money(q.regularFeeCents)} isFree />
        </dd>
      </div>
    ) : null;
  const sum = (key: 'protectCents' | 'paymentCents') => q.sellers.reduce((n, s) => n + s.fees[key], 0);
  const protect = sum('protectCents');
  const payment = sum('paymentCents');
  // Either fee can be the seller's: only what adds up to the buyer's part is listed by name.
  const lines: [string, number][] =
    protect + payment === q.feeCents
      ? [
          ['Tulio Protect fee', protect],
          ['Payment fee', payment],
        ]
      : [[q.feeCents === protect ? 'Tulio Protect fee' : 'Payment fee', q.feeCents]];
  return lines
    .filter(([, cents]) => cents > 0)
    .map(([label, cents]) => (
      <div key={label} className="flex justify-between">
        <dt className="text-muted">{label}</dt>
        <dd className="font-semibold">{money(cents)}</dd>
      </div>
    ));
}
