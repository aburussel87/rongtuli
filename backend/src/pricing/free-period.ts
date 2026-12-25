import type { Pricing } from '@prisma/client';

export type FreePeriod = Pick<Pricing, 'freeFrom' | 'freeUntil'>;

export const isFreePeriod = ({ freeFrom, freeUntil }: FreePeriod, now = new Date()): boolean =>
  !!freeFrom && !!freeUntil && freeFrom <= now && now < freeUntil;
