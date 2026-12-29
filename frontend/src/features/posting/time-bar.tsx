import { date } from '@/lib/format';
import { count } from '@/lib/pricing';
import { daysTo, inDays } from './days';

export interface Stretch {
  label: string;
  days: number;
  paint: 1 | 2 | 3 | 4 | 5;
}

/** Stretches of time as strokes of paint, as long as their share of it. */
export function TimeBar({ stretches, end }: { stretches: Stretch[]; end: string }) {
  const total = stretches.reduce((sum, s) => sum + s.days, 0) || 1;
  return (
    <div>
      <div className="flex gap-1.5" aria-hidden>
        {stretches.map((s) => (
          <span key={s.label} className="h-3 min-w-3 rounded-full transition-[flex-grow] duration-700" style={{ flexGrow: s.days / total, flexBasis: 0, background: `var(--paint-${s.paint})` }} />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-2">
        {stretches.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--paint-${s.paint})` }} aria-hidden />
            {s.label}: <b>{count(s.days, 'day')}</b>
          </li>
        ))}
        <li className="sm:ml-auto">{end}</li>
      </ul>
    </div>
  );
}

/** What a date leaves for the work: the delivery days come off. */
export function WorkTime({ due, deliveryDays }: { due: string; deliveryDays: number }) {
  if (!due) return null;
  const work = daysTo(due) - deliveryDays;
  if (work < 1)
    return (
      <p role="status" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
        {deliveryDays ? `Delivery takes ${count(deliveryDays, 'day')} of it, so there is no time left to work. Choose a later day.` : 'Choose a later day, so there is time to work.'}
      </p>
    );
  return (
    <div className="rounded-2xl bg-surface-2 p-4">
      <TimeBar
        stretches={[{ label: 'Work', days: work, paint: 1 }, ...(deliveryDays ? [{ label: 'Delivery', days: deliveryDays, paint: 3 } as const] : [])]}
        end={deliveryDays ? `Sent by ${date(inDays(-deliveryDays, due))}, there by ${date(due)}` : `Finished by ${date(due)}`}
      />
    </div>
  );
}
