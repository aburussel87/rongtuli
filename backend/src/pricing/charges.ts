import type { Pricing } from '@prisma/client';

/** Everything Tulio charges, at nothing: what counts in the free period. */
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

export type ChargeKey = keyof typeof NO_CHARGES;
export type Charges = Record<ChargeKey, number>;

export const CHARGE_KEYS = Object.keys(NO_CHARGES) as ChargeKey[];

export const eachCharge = <T>(value: (key: ChargeKey) => T) => Object.fromEntries(CHARGE_KEYS.map((k) => [k, value(k)])) as Record<ChargeKey, T>;

export const chargesOf = (p: Charges): Charges => eachCharge((k) => p[k]);

/** The compare prices as staff set them. 0: none. */
export const compareOf = ({ comparePrices }: Pick<Pricing, 'comparePrices'>): Charges => {
  const set = comparePrices as Partial<Charges>;
  return eachCharge((k) => set[k] ?? 0);
};

/** With the charges that staff set free one by one at 0. */
export const withFree = (p: Pricing): Pricing => ({ ...p, ...eachCharge((k) => (p.freeCharges.includes(k) ? 0 : p[k])) });

/** The price to cross out beside each charge: the compare price, or the kept price of what is free on its own. 0: none. */
export const crossedOut = (p: Pricing): Charges => {
  const compare = compareOf(p);
  return eachCharge((k) => Math.max(compare[k], p.freeCharges.includes(k) ? p[k] : 0));
};
