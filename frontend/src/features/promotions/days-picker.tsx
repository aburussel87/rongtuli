'use client';
import { money } from '@/lib/format';
import { count } from '@/lib/pricing';

export const MAX_DAYS = 30;

/** How long to run, and what that costs. */
export function DaysPicker({ days, onChange, dayCents }: { days: number; onChange: (days: number) => void; dayCents: number }) {
  return (
    <div>
      <label className="label" htmlFor="promo-days">
        For {count(days, 'day')}
      </label>
      <input id="promo-days" type="range" min={1} max={MAX_DAYS} value={days} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" />
      <p className="mt-1 text-sm">
        {dayCents ? (
          <>
            <b className="text-lg">{money(dayCents * days)}</b> <span className="text-muted">at {money(dayCents)} a day</span>
          </>
        ) : (
          <b className="text-good">Free right now</b>
        )}
      </p>
    </div>
  );
}
