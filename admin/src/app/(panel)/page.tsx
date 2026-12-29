'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { PageHeader } from '@/components/admin';
import { ErrorBox, Stat } from '@/components/ui';
import { Attention } from '@/features/dashboard/attention';
import { LatestOrders, LatestReports } from '@/features/dashboard/latest';
import { RevenueTiles } from '@/features/dashboard/revenue-tiles';
import { can, useStaff } from '@/lib/auth';
import { money } from '@/lib/format';
import { useDashboard } from '@/lib/use-dashboard';

export default function DashboardPage() {
  const { me } = useStaff();
  const q = useDashboard();
  if (q.isLoading || !me) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const d = q.data;
  const orders = can(me, 'orders');
  const seesMoney = orders || can(me, 'payouts');

  return (
    <div className="space-y-6">
      <PageHeader title={`Hi, ${me.displayName.split(' ')[0]}`} note="What needs attention today." />
      <Attention me={me} numbers={d} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Members" value={d.users} />
        <Stat label="New in 30 days" value={d.newUsers30d} />
        <Stat label="Artists with work" value={d.artists} />
        <Stat label="Published artworks" value={d.publishedArtworks} />
        <Stat label="Orders in 30 days" value={d.orders30d} />
        <Stat label="Active commissions" value={d.activeCommissions} />
        <Stat label="Open jobs" value={d.openJobs} />
        {seesMoney && <Stat label="Sales in 30 days" value={money(d.gmv30dCents)} />}
        {seesMoney && <Stat label="Held for artists" value={money(d.heldCents)} />}
        {seesMoney && <Stat label={`Payouts waiting (${d.pendingPayouts.count})`} value={money(d.pendingPayouts.amountCents)} />}
      </div>
      {can(me, 'pricing') && <RevenueTiles revenue={d.revenue30d} />}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {can(me, 'reports') && <LatestReports reports={d.recentReports} />}
        {orders && <LatestOrders orders={d.recentOrders} />}
      </div>
    </div>
  );
}
