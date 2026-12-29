'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ErrorBox, Stat } from '@/components/ui';
import { get } from '@/lib/api';
import { compact, money } from '@/lib/format';
import { CommissionsPanel } from './commissions-panel';
import { RecentOrders } from './recent-orders';
import type { StudioSummary } from './types';

export function StudioDashboard() {
  const s = useQuery({ queryKey: ['studio', 'summary'], queryFn: () => get<StudioSummary>('/studio/summary') });

  if (s.isLoading) return <PageSkeleton />;
  if (!s.data) return <ErrorBox error={s.error} />;
  const d = s.data;
  const published = d.artworks.PUBLISHED ?? 0;
  const waiting = d.artworks.PENDING ?? 0;
  const drafts = d.artworks.DRAFT ?? 0;

  return (
    <div>
      <h2 className="h2">Dashboard</h2>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 max-[1099px]:[&>:last-child]:col-span-2 min-[1100px]:grid-cols-5">
        <Stat label="Earned this month" value={money(d.earnedThisMonthCents)} />
        <Stat label="Held by Tulio" value={money(d.heldCents)} />
        <Stat label="Waiting to pay out" value={money(d.pendingPayoutCents)} />
        <Stat label="Orders to ship" value={d.ordersToShip} />
        <Stat label="Profile views (30 days)" value={compact(d.profileViews30d)} />
      </div>

      {published + waiting === 0 && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-4 bg-primary-soft/60 p-5">
          <div>
            <p className="font-bold">Post your first piece</p>
            <p className="text-sm text-ink-2">{drafts ? `You have ${drafts} draft${drafts > 1 ? 's' : ''} waiting.` : 'Upload a work to start building your audience.'}</p>
          </div>
          <Link href={drafts ? '/studio/artworks' : '/upload'} className="btn btn-primary">
            {drafts ? 'Finish a draft' : 'Upload art'}
          </Link>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <RecentOrders orders={d.recentOrders} />

        <div className="min-w-0 space-y-6">
          <CommissionsPanel d={d} />

          {!d.adultConfirmed && (
            <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">Selling and commissions need you to confirm you're 18 or older. We'll ask when you first list something.</p>
          )}
        </div>
      </div>
    </div>
  );
}
