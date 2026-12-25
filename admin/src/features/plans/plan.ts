import { date } from '@/lib/format';
import { count } from '@/lib/pricing';

export interface PlanState {
  status: 'FREE' | 'ACTIVE' | 'GRACE' | 'BASIC';
  until: string | null;
  dueAt: string | null;
  cancelled: boolean;
  /** Free days from Tulio they still have. `from`: when they start, or null while they run. */
  gift?: { from: string | null; until: string; daysLeft: number } | null;
}

const LABEL = { FREE: 'Free for everyone', ACTIVE: 'Paid', GRACE: 'Payment due', BASIC: 'Free plan' };

export function planLabel(p: PlanState): string {
  const label = p.status === 'ACTIVE' && p.gift && !p.gift.from ? 'Free days from Tulio' : LABEL[p.status];
  return p.cancelled ? `${label}, cancelled` : label;
}

/** Until when they have what `planLabel` says. */
export function planUntil({ status, until, dueAt, gift }: PlanState): string {
  if (status === 'ACTIVE' && gift) return gift.from ? date(gift.from) : `${date(until)} (${count(gift.daysLeft, 'day')} left)`;
  if (status === 'GRACE') return `Free plan from ${date(until)}`;
  if (status === 'FREE') return until ? date(until) : 'No end set';
  return until ? date(until) : dueAt ? `Due ${date(dueAt)}` : '—';
}

/** Free days that come on top of what `planUntil` says. */
export function giftAfter({ status, gift }: PlanState): string | null {
  if (!gift || (status === 'ACTIVE' && !gift.from)) return null;
  return gift.from ? `then ${count(gift.daysLeft, 'free day')} from Tulio, until ${date(gift.until)}` : `${count(gift.daysLeft, 'free day')} from Tulio left, until ${date(gift.until)}`;
}
