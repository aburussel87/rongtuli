'use client';
import { PriceTag } from '@/components/price-tag';
import { money } from '@/lib/format';
import { count, type Cost } from '@/lib/pricing';

export const MAX_DAYS = 30;

/** How long to run, and what that costs. */
export function DaysPicker({ days, onChange, day }: { days: number; onChange: (days: number) => void; /** The price of one day. */ day: Cost }) {
  return (
    <div>
      <label className="label" htmlFor="promo-days">
        For {count(days, 'day')}
      </label>
      <input id="promo-days" type="range" min={1} max={MAX_DAYS} value={days} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" />
      <p className="mt-1 text-sm">
        {day.now || day.was ? (
          <>
            <b className="text-lg">
              <PriceTag cost={{ now: day.now * days, was: day.was * days }} show={money} />
            </b>{' '}
            {day.now > 0 && <span className="text-muted">at {money(day.now)} a day</span>}
          </>
        ) : (
          <b className="text-good">Free right now</b>
        )}
      </p>
    </div>
  );
}
