import type { Metadata } from 'next';
import { PricingView } from '@/features/pricing/pricing-view';
import { getPricing } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'What Tulio costs artists and buyers: the artist plan, fees on sales, promotions and job credits, in taka.',
  alternates: { canonical: '/pricing' },
};

export default async function PricingPage() {
  return <PricingView prices={await getPricing()} />;
}
