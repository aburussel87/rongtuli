import type { ArtistPlan, PlanPayment } from '@prisma/client';
import { isFreePeriod, type FreePeriod } from '../pricing/free-period';

const DAY = 86_400_000;

/** Free days from Tulio that an artist still has. */
export interface PlanGift {
  /** When they start: after the month they paid for, or after the free period. Null: they are running. */
  from: Date | null;
  until: Date;
  daysLeft: number;
}

/**
 * When `days` free days end. They come after what the artist already has, and time in the free period
 * doesn't use them up.
 */
export function giftEnd({ freeFrom, freeUntil }: FreePeriod, paidUntil: Date | null, days: number, now = new Date()): Date {
  const from = Math.max(+now, +(paidUntil ?? 0));
  const end = from + days * DAY;
  if (!freeFrom || !freeUntil || +freeUntil <= from || +freeFrom >= end) return new Date(end);
  const usedBefore = Math.max(0, +freeFrom - from);
  return new Date(+freeUntil + days * DAY - usedBefore);
}

/** The part of the plan nobody paid for: whatever runs past the last month that was paid. */
export function giftOf(prices: FreePeriod, plan: Pick<ArtistPlan, 'paidUntil'> | null, lastPayment: Pick<PlanPayment, 'periodEnd'> | undefined, now = new Date()): PlanGift | null {
  const until = plan?.paidUntil;
  const paid = +(lastPayment?.periodEnd ?? 0);
  if (!until || until <= now || +until <= paid) return null;
  const free = isFreePeriod(prices, now) && until > prices.freeUntil! ? +prices.freeUntil! : 0;
  const from = Math.max(+now, paid, free);
  return { from: from > +now ? new Date(from) : null, until, daysLeft: Math.ceil((+until - from) / DAY) };
}

/** For giftOf: the payment that reaches furthest. */
export const LAST_PAYMENT = { orderBy: { periodEnd: 'desc' }, take: 1, select: { periodEnd: true } } as const;
