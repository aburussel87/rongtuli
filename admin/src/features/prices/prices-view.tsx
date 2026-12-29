'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/admin';
import { ErrorBox } from '@/components/ui';
import { RevenueTiles } from '@/features/dashboard/revenue-tiles';
import { get } from '@/lib/api';
import { CreditPacks } from './credit-packs';
import { PriceForm } from './price-form';
import type { AdminPricing } from './types';

export function PricesView() {
  const q = useQuery({ queryKey: ['pricing'], queryFn: () => get<AdminPricing>('/admin/pricing') });
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  return (
    <div className="space-y-5">
      <PageHeader title="Prices" note="Switch a price to Free to keep the amount for later. A compare price is crossed out in red beside the real one." />
      <RevenueTiles revenue={q.data.revenue} />
      <PriceForm prices={q.data} />
      <CreditPacks />
    </div>
  );
}
