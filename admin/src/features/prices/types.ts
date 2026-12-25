import type { Pricing } from '@/lib/pricing';
import type { Revenue } from '@/lib/use-dashboard';

export interface AdminPricing extends Pricing {
  /** The day Tulio opened. The artist plan's free months count from here. */
  launchedAt: string | null;
  revenue: Revenue;
}

export interface CreditPack {
  id: string;
  credits: number;
  priceCents: number;
  isActive: boolean;
}
