import type { Pricing } from '@prisma/client';

export type FeeRules = Pick<Pricing, 'protectFeeBps' | 'protectFeePayer' | 'paymentFeeBps' | 'paymentFeePayer'>;

export interface Fees {
  /** What Tulio Protect costs on this order. */
  protectCents: number;
  /** The payment provider's own charge (bKash). */
  paymentCents: number;
  /** Added to the buyer's total, and the two parts of it. */
  buyerCents: number;
  buyerProtectCents: number;
  buyerPaymentCents: number;
  /** Taken out of the seller's payment. */
  sellerCents: number;
}

const share = (cents: number, bps: number) => Math.round((cents * bps) / 10_000);

/**
 * The fees on one protected order. Tulio Protect is a share of the price of the work; the
 * payment fee is a share of the money that actually moves (shipping and buyer fees included).
 */
export function feesFor(rules: FeeRules, priceCents: number, chargedCents = priceCents): Fees {
  const protectCents = share(priceCents, rules.protectFeeBps);
  const buyerProtect = rules.protectFeePayer === 'BUYER' ? protectCents : 0;
  const paymentCents = share(chargedCents + buyerProtect, rules.paymentFeeBps);
  const buyerPayment = rules.paymentFeePayer === 'BUYER' ? paymentCents : 0;
  return {
    protectCents,
    paymentCents,
    buyerCents: buyerProtect + buyerPayment,
    buyerProtectCents: buyerProtect,
    buyerPaymentCents: buyerPayment,
    // Never more than the work costs.
    sellerCents: Math.min(priceCents, protectCents - buyerProtect + paymentCents - buyerPayment),
  };
}
