'use client';
import type { Pricing } from '@/lib/pricing';
import { usePricing } from '@/lib/use-pricing';
import { PricingView } from './pricing-view';

/** The page starts with the prices it was rendered with (up to a minute old) and follows the current ones. */
export function LivePricing({ initial }: { initial: Pricing }) {
  return <PricingView prices={usePricing() ?? initial} />;
}
