import type { ArtistPlan, Pricing } from '@prisma/client';
import { isFreePeriod } from '../pricing/free-period';

const DAY = 86_400_000;

/**
 * FREE      the plan costs nothing, or a free period is running
 * ACTIVE    paid up
 * GRACE     a payment is due, but selling goes on for `graceDays` more (never, while that is 0)
 * BASIC     no paid plan: a few artworks stay (FreePlanService); no commissions or job applications
 */
export type PlanStatus = 'FREE' | 'ACTIVE' | 'GRACE' | 'BASIC';

export interface PlanState {
  status: PlanStatus;
  /** FREE: when it ends (null: no end set). ACTIVE: paid until. GRACE: when the free plan starts. */
  until: Date | null;
  /** When the next (or the missed) payment is due. */
  dueAt: Date | null;
  cancelled: boolean;
}

type PlanPrices = Pick<Pricing, 'freeFrom' | 'freeUntil' | 'monthlyCents' | 'monthlyFrom' | 'graceDays'>;

export function planState(prices: PlanPrices, plan: Pick<ArtistPlan, 'paidUntil' | 'cancelledAt'> | null, joinedAt: Date, now = new Date()): PlanState {
  const cancelled = !!plan?.cancelledAt;
  const free = (until: Date | null): PlanState => ({ status: 'FREE', until, dueAt: until, cancelled });
  if (prices.monthlyCents === 0) return free(null);
  if (isFreePeriod(prices, now)) return free(prices.freeUntil);

  const paidUntil = plan?.paidUntil ?? null;
  if (paidUntil && now < paidUntil) return { status: 'ACTIVE', until: paidUntil, dueAt: cancelled ? null : paidUntil, cancelled };

  // Billing starts at the latest of: last free period over, joined, plan became paid, last paid month over.
  const dueAt = new Date(Math.max(prices.freeUntil && prices.freeUntil <= now ? +prices.freeUntil : 0, +joinedAt, +(prices.monthlyFrom ?? 0), +(paidUntil ?? 0)));
  const graceEnds = new Date(+dueAt + prices.graceDays * DAY);
  // Someone who cancelled chose to stop, so there is no payment to wait for.
  if (!cancelled && now < graceEnds) return { status: 'GRACE', until: graceEnds, dueAt, cancelled };
  return { status: 'BASIC', until: null, dueAt, cancelled };
}
