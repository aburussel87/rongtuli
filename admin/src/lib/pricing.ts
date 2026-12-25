/* Copied from frontend/src/lib/pricing.ts by scripts/sync-shared.ts. Edit it there. */
import { bdTime } from './bd-time';
import { money } from './money';

/** Everything that can cost something. Money in paisa, fees in hundredths of a percent. */
export interface Charges {
  monthlyCents: number;
  artworkDayCents: number;
  profileDayCents: number;
  jobDayCents: number;
  adDayCents: number;
  protectFeeBps: number;
  paymentFeeBps: number;
  creditsPerApplication: number;
}

/** What staff set in the admin panel. */
export interface PriceRules extends Charges {
  graceDays: number;
  /** Higher prices to show crossed out. 0: none. */
  compare: Charges;
  /** Artworks someone can have without a paid plan. */
  freeArtworks: number;
  protectFeePayer: 'BUYER' | 'SELLER';
  paymentFeePayer: 'BUYER' | 'SELLER';
  autoConfirmDays: number;
  evidenceDays: number;
  decisionDays: number;
  /** The free period. */
  freeFrom: string | null;
  freeUntil: string | null;
  /** The free period is running. */
  isFree: boolean;
}

/**
 * As the website gets it: the charges are what counts now (0 while something is free), `regular` what counts
 * outside the free period.
 */
export interface Pricing extends PriceRules {
  regular: Charges;
}

/** Used by pages that must render while the API can't be reached: what the database starts with. */
export const NO_CHARGE: Pricing = (() => {
  const regular: Charges = { monthlyCents: 0, artworkDayCents: 0, profileDayCents: 0, jobDayCents: 0, adDayCents: 0, protectFeeBps: 0, paymentFeeBps: 0, creditsPerApplication: 0 };
  return { ...regular, regular, compare: regular, graceDays: 0, freeArtworks: 5, protectFeePayer: 'BUYER', paymentFeePayer: 'BUYER', autoConfirmDays: 7, evidenceDays: 3, decisionDays: 7, freeFrom: null, freeUntil: null, isFree: false };
})();

/** Fills in what an API from before the free period leaves out: the site and the API are deployed separately. */
export const withDefaults = (p: Partial<Pricing>): Pricing => ({ ...NO_CHARGE, ...p, regular: p.regular ?? { ...NO_CHARGE.regular, ...p } });

/** 550 → "5.5%" */
export const percent = (bps: number) => `${Number((bps / 100).toFixed(2))}%`;
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What something costs now (0: free) and the higher price to cross out beside it (0: none). */
export interface Cost {
  now: number;
  was: number;
}
/** `was` only counts when it is more. */
export const cost = (now: number, was = 0): Cost => ({ now, was: was > now ? was : 0 });
export const costOf = (p: Pricing, key: keyof Charges): Cost => cost(p[key], Math.max(p.compare[key], p.regular[key]));

/** ", instead of ৳500" while a price is lowered. */
const insteadOf = (price: number, compare: number, show: (n: number) => string) => (compare > price ? `, instead of ${show(compare)}` : '');

/** The artist plan's price in a few words. */
export function planPrice({ regular, compare, isFree, freeUntil }: Pricing): string {
  if (!regular.monthlyCents) return 'free right now';
  const price = `${money(regular.monthlyCents)} a month${insteadOf(regular.monthlyCents, compare.monthlyCents, money)}`;
  return isFree && freeUntil ? `free until ${bdTime(freeUntil)}, then ${price}` : price;
}

const PAYER = { BUYER: 'paid by the buyer', SELLER: 'taken from the seller’s money' };
/** The fees on a sale in one or two sentences. */
export function feeSentence({ regular, compare, isFree, freeUntil, protectFeePayer, paymentFeePayer }: Pricing): string {
  const fees = [
    regular.protectFeeBps && `a Tulio Protect fee of ${percent(regular.protectFeeBps)}${insteadOf(regular.protectFeeBps, compare.protectFeeBps, percent)}, ${PAYER[protectFeePayer]}`,
    regular.paymentFeeBps && `the payment provider’s fee of ${percent(regular.paymentFeeBps)}${insteadOf(regular.paymentFeeBps, compare.paymentFeeBps, percent)}, ${PAYER[paymentFeePayer]}`,
  ].filter(Boolean);
  if (!fees.length) return 'There are no fees on sales right now.';
  if (isFree && freeUntil) return `There are no fees on sales until ${bdTime(freeUntil)}. After that each sale has ${fees.join(', and ')}.`;
  return `Each sale has ${fees.join(', and ')}.`;
}

/** Milliseconds until the free period next starts or ends, or undefined when nothing is coming. */
export function untilNextChange({ freeFrom, freeUntil }: Pricing, now = Date.now()): number | undefined {
  const next = [freeFrom, freeUntil].map((t) => (t ? Date.parse(t) - now : 0)).filter((ms) => ms > 0);
  return next.length ? Math.min(...next) : undefined;
}
