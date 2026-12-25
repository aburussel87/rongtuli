import type { PriceRules } from '@/lib/pricing';
import type { Revenue } from '@/lib/use-dashboard';

/** The prices as set, whether or not the free period is running. */
export interface AdminPricing extends PriceRules {
  revenue: Revenue;
}

export interface CreditPack {
  id: string;
  credits: number;
  priceCents: number;
  isActive: boolean;
}
