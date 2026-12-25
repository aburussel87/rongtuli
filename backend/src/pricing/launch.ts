import type { Pricing } from '@prisma/client';

/** The same day `months` later; short months use their last day. `day` keeps a 31st from drifting to the 28th. */
export function addMonths(from: Date, months: number, day = from.getUTCDate()): Date {
  const d = new Date(from);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/** End of the launch promotion, or null while no launch day is set. */
export const launchPeriodEnd = (p: Pick<Pricing, 'launchedAt' | 'freeMonths'>): Date | null =>
  p.launchedAt && addMonths(p.launchedAt, p.freeMonths);
