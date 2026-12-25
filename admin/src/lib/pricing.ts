/* Copied from frontend/src/lib/pricing.ts by scripts/sync-shared.ts. Edit it there. */
import { date, money } from './format';

/** Prices, fees and deadlines, set by staff in the admin panel. Money in cents, fees in hundredths of a percent. */
export interface Pricing {
  freeMonths: number;
  monthlyCents: number;
  graceDays: number;
  artworkDayCents: number;
  profileDayCents: number;
  jobDayCents: number;
  adDayCents: number;
  protectFeeBps: number;
  protectFeePayer: 'BUYER' | 'SELLER';
  paymentFeeBps: number;
  paymentFeePayer: 'BUYER' | 'SELLER';
  autoConfirmDays: number;
  evidenceDays: number;
  decisionDays: number;
  creditsPerApplication: number;
  /** End of the launch period in which the artist plan costs nothing. */
  freeUntil: string | null;
}

/** Used by pages that must render while the API can't be reached: what the database starts with. */
export const NO_CHARGE: Pricing = {
  freeMonths: 2,
  monthlyCents: 0,
  graceDays: 7,
  artworkDayCents: 0,
  profileDayCents: 0,
  jobDayCents: 0,
  adDayCents: 0,
  protectFeeBps: 0,
  protectFeePayer: 'BUYER',
  paymentFeeBps: 0,
  paymentFeePayer: 'BUYER',
  autoConfirmDays: 7,
  evidenceDays: 3,
  decisionDays: 7,
  creditsPerApplication: 0,
  freeUntil: null,
};

/** 550 → "5.5%" */
export const percent = (bps: number) => `${Number((bps / 100).toFixed(2))}%`;
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "Free", or "$5 a month". */
export const priceOr = (cents: number, unit: string) => (cents ? `${money(cents)} ${unit}` : 'Free');

/** The artist plan's price in a few words. */
export const planPrice = (p: Pricing) =>
  p.monthlyCents === 0 ? 'free right now' : p.freeUntil && new Date(p.freeUntil) > new Date() ? `free until ${date(p.freeUntil)}, then ${money(p.monthlyCents)} a month` : `${money(p.monthlyCents)} a month`;

const PAYER = { BUYER: 'paid by the buyer', SELLER: 'taken from the seller’s money' };
/** The fees on a sale in one sentence. */
export function feeSentence(p: Pricing): string {
  const fees = [
    p.protectFeeBps && `a Tulio Protect fee of ${percent(p.protectFeeBps)}, ${PAYER[p.protectFeePayer]}`,
    p.paymentFeeBps && `the payment provider’s fee of ${percent(p.paymentFeeBps)}, ${PAYER[p.paymentFeePayer]}`,
  ].filter(Boolean);
  return fees.length ? `Each sale has ${fees.join(', and ')}.` : 'There are no fees on sales right now.';
}
