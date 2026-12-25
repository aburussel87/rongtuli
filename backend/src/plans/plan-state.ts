import type { ArtistPlan, Pricing } from '@prisma/client';
import { launchPeriodEnd } from '../pricing/launch';

const DAY = 86_400_000;

/**
 * FREE      the plan costs nothing, or Tulio's launch period is still running
 * ACTIVE    paid up
 * GRACE     a payment is due, but selling goes on for a few more days
 * PAUSED    works for sale are hidden and new orders are paused until the fee is paid
 */
export type PlanStatus = 'FREE' | 'ACTIVE' | 'GRACE' | 'PAUSED';

export interface PlanState {
  status: PlanStatus;
  /** FREE: when it ends (null: no end set). ACTIVE: paid until. GRACE: when selling pauses. */
  until: Date | null;
  /** When the next (or the missed) payment is due. */
  dueAt: Date | null;
  cancelled: boolean;
}

type PlanPrices = Pick<Pricing, 'launchedAt' | 'freeMonths' | 'monthlyCents' | 'monthlyFrom' | 'graceDays'>;

export function planState(prices: PlanPrices, plan: Pick<ArtistPlan, 'paidUntil' | 'cancelledAt'> | null, joinedAt: Date, now = new Date()): PlanState {
  const cancelled = !!plan?.cancelledAt;
  const free = (until: Date | null): PlanState => ({ status: 'FREE', until, dueAt: until, cancelled });
  if (prices.monthlyCents === 0) return free(null);
  const freeUntil = launchPeriodEnd(prices);
  if (!freeUntil) return free(null);
  if (now < freeUntil) return free(freeUntil);

  const paidUntil = plan?.paidUntil ?? null;
  if (paidUntil && now < paidUntil) return { status: 'ACTIVE', until: paidUntil, dueAt: cancelled ? null : paidUntil, cancelled };

  // Billing starts at the latest of: launch period over, joined, plan became paid, last paid month over.
  const dueAt = new Date(Math.max(+freeUntil, +joinedAt, +(prices.monthlyFrom ?? 0), +(paidUntil ?? 0)));
  const graceEnds = new Date(+dueAt + prices.graceDays * DAY);
  // Someone who cancelled chose to stop, so there is no payment to wait for.
  if (!cancelled && now < graceEnds) return { status: 'GRACE', until: graceEnds, dueAt, cancelled };
  return { status: 'PAUSED', until: null, dueAt, cancelled };
}
