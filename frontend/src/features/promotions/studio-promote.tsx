'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Easel, Megaphone } from '@/components/icons';
import { ErrorBox, Tabs } from '@/components/ui';
import { get } from '@/lib/api';
import { usePricing } from '@/lib/use-pricing';
import { AdForm } from './ad-form';
import { PromoteForm } from './promote-form';
import { PromotionList } from './promotion-list';
import type { Promotion } from './types';

export function StudioPromote() {
  const pricing = usePricing();
  const [tab, setTab] = useState<'own' | 'ad'>('own');
  const mine = useQuery({ queryKey: ['promotions', 'mine'], queryFn: () => get<Promotion[]>('/promotions/mine') });
  if (!pricing || mine.isLoading) return <PageSkeleton />;
  return (
    <div>
      <h2 className="h2">Promote</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Be shown at the top of search results, in the feed and on category pages, always with a “Promoted” tag. You can run up to 5 at a time. A page shows one of yours per visit, so everyone gets a fair turn.{' '}
        <Link href="/legal/selling#promoted" className="link">
          Rules
        </Link>
      </p>
      <div className="mt-5 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <section className="card p-5 sm:p-6">
          <Tabs
            tabs={[
              { value: 'own', label: 'My work', icon: Easel },
              { value: 'ad', label: 'Company ad', icon: Megaphone },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === 'own' ? <PromoteForm pricing={pricing} /> : <AdForm pricing={pricing} />}
        </section>
        <section className="min-w-0">
          <h3 className="mb-3 text-sm font-bold">My promotions</h3>
          <ErrorBox error={mine.error} />
          {mine.data && <PromotionList items={mine.data} />}
        </section>
      </div>
    </div>
  );
}
