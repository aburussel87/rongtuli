import type { Charges, PriceRules } from '@/lib/pricing';
import type { Revenue } from '@/lib/use-dashboard';

/** The prices as set, whether or not they count right now. */
export interface AdminPricing extends Omit<PriceRules, 'freeArtworks'> {
  /** What is free on its own. */
  free: Record<keyof Charges, boolean>;
  revenue: Revenue;
}

export interface CreditPack {
  id: string;
  credits: number;
  priceCents: number;
  /** Free for now; the price is kept. */
  isFree: boolean;
  /** Shown crossed out. 0: none. */
  compareCents: number;
  isActive: boolean;
}
