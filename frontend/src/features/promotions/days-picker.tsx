'use client';
import { PriceTag } from '@/components/price-tag';
import { money } from '@/lib/format';
import { count } from '@/lib/pricing';

export const MAX_DAYS = 30;

/** How long to run, and what that costs. */
export function DaysPicker({ days, onChange, dayCents, isFree }: { days: number; onChange: (days: number) => void; /** The usual price. */ dayCents: number; isFree: boolean }) {
  return (
    <div>
      <label className="label" htmlFor="promo-days">
        For {count(days, 'day')}
      </label>
      <input id="promo-days" type="range" min={1} max={MAX_DAYS} value={days} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" />
      <p className="mt-1 text-sm">
        {dayCents ? (
          <>
            <b className="text-lg">
              <PriceTag usual={money(dayCents * days)} isFree={isFree} />
            </b>{' '}
            {!isFree && <span className="text-muted">at {money(dayCents)} a day</span>}
          </>
        ) : (
          <b className="text-good">Free right now</b>
        )}
      </p>
    </div>
  );
}
