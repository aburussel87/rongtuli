import { Stat } from '@/components/ui';
import { money } from '@/lib/format';
import type { Revenue } from '@/lib/use-dashboard';

/** What Tulio earned in the last 30 days, by source. */
export const RevenueTiles = ({ revenue: r }: { revenue: Revenue }) => (
  <section>
    <h2 className="mb-2 text-sm font-bold">Earned in the last 30 days</h2>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Stat label="Artist plans" value={money(r.plansCents)} />
      <Stat label="Promotions" value={money(r.promotionsCents)} />
      <Stat label="Tulio Protect" value={money(r.protectCents)} />
      <Stat label="Job credits" value={money(r.creditsCents)} />
    </div>
  </section>
);
