import type { Pricing } from '@prisma/client';

export type FreePeriod = Pick<Pricing, 'freeFrom' | 'freeUntil'>;

/** Everything Tulio charges. In the free period all of it is 0. */
export const NO_CHARGES = {
  monthlyCents: 0,
  artworkDayCents: 0,
  profileDayCents: 0,
  jobDayCents: 0,
  adDayCents: 0,
  protectFeeBps: 0,
  paymentFeeBps: 0,
  creditsPerApplication: 0,
} satisfies Partial<Pricing>;

export type Charges = { [K in keyof typeof NO_CHARGES]: number };

export const isFreePeriod = ({ freeFrom, freeUntil }: FreePeriod, now = new Date()): boolean =>
  !!freeFrom && !!freeUntil && freeFrom <= now && now < freeUntil;

export const chargesOf = (p: Charges): Charges =>
  Object.fromEntries(Object.keys(NO_CHARGES).map((k) => [k, p[k as keyof Charges]])) as Charges;
