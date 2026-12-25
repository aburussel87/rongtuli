import type { Metadata } from 'next';
import { LivePricing } from '@/features/pricing/live-pricing';
import { getPricing } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'What Tulio costs artists and buyers: the artist plan, fees on sales, promotions and job credits, in taka.',
  alternates: { canonical: '/pricing' },
};

export default async function PricingPage() {
  return <LivePricing initial={await getPricing()} />;
}
