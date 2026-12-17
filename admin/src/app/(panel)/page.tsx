'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { PageHeader, StatusPill } from '@/components/admin';
import { ErrorBox, PageLoader, Stat } from '@/components/ui';
import { get } from '@/lib/api';
import { can, useStaff } from '@/lib/auth';
import { money, REASON_LABEL, timeAgo } from '@/lib/format';

interface Dashboard {
  users: number;
  newUsers30d: number;
  artists: number;
  publishedArtworks: number;
  orders30d: number;
  gmv30dCents: number;
  fees30dCents: number;
  openReports: number;
  openDisputes: number;
  activeCommissions: number;
  pendingPayouts: { count: number; amountCents: number };
  recentReports: { id: string; targetLabel: string; reason: string; createdAt: string }[];
  recentOrders: {
    id: string;
    number: number;
    status: string;
    totalCents: number;
    createdAt: string;
    buyer: { username: string } | null;
    seller: { username: string } | null;
    items: { artworkTitle: string; listingName: string }[];
  }[];
}

export default function DashboardPage() {
  const { me } = useStaff();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => get<Dashboard>('/admin/dashboard') });
  if (q.isLoading) return <PageLoader />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const d = q.data;
  const admin = can(me, 'orders') || can(me, 'payouts');

  return (
    <div>
      <PageHeader title={`Hi, ${me?.displayName.split(' ')[0] ?? 'there'}`} sub="What needs attention today." />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href="/reports" className={`card flex items-center justify-between gap-4 p-5 transition hover:-translate-y-0.5 ${d.openReports ? 'ring-2 ring-warn/40' : ''}`}>
          <div>
            <p className="text-sm text-muted">Open reports</p>
            <p className="text-3xl font-extrabold">{d.openReports}</p>
          </div>
          <span className="btn btn-soft btn-sm">Review →</span>
        </Link>
        <Link href="/disputes" className={`card flex items-center justify-between gap-4 p-5 transition hover:-translate-y-0.5 ${d.openDisputes ? 'ring-2 ring-bad/30' : ''}`}>
          <div>
            <p className="text-sm text-muted">Open disputes</p>
            <p className="text-3xl font-extrabold">{d.openDisputes}</p>
          </div>
          <span className="btn btn-soft btn-sm">Review →</span>
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Members" value={d.users} />
        <Stat label="New members (30 days)" value={d.newUsers30d} />
        <Stat label="Artists with work" value={d.artists} />
        <Stat label="Published artworks" value={d.publishedArtworks} />
        <Stat label="Orders (30 days)" value={d.orders30d} />
        {admin && <Stat label="Sales (30 days)" value={money(d.gmv30dCents)} />}
        {admin && <Stat label="Fees earned (30 days)" value={money(d.fees30dCents)} />}
        <Stat label="Active commissions" value={d.activeCommissions} />
        {admin && <Stat label={`Payouts waiting (${d.pendingPayouts.count})`} value={money(d.pendingPayouts.amountCents)} />}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="card min-w-0 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="h2">Latest reports</h2>
            <Link href="/reports" className="link text-sm">
              All reports
            </Link>
          </div>
          {d.recentReports.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No open reports. Nice.</p>
          ) : (
            <ul className="divide-y divide-line">
              {d.recentReports.map((r) => (
                <li key={r.id}>
                  <Link href={`/reports/${r.id}`} className="flex min-w-0 items-center gap-3 py-3 hover:opacity-80">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{r.targetLabel}</p>
                      <p className="text-xs text-muted">{timeAgo(r.createdAt)}</p>
                    </div>
                    <span className="pill shrink-0 bg-warn-soft text-warn">{REASON_LABEL[r.reason] ?? r.reason}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card min-w-0 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="h2">Latest orders</h2>
            {admin && (
              <Link href="/orders" className="link text-sm">
                All orders
              </Link>
            )}
          </div>
          {d.recentOrders.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {d.recentOrders.map((o) => {
                const row = (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        #{o.number} · {o.items[0]?.artworkTitle}
                      </p>
                      <p className="truncate text-xs text-muted">
                        @{o.buyer?.username ?? '—'} → @{o.seller?.username ?? '—'} · {timeAgo(o.createdAt)}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold">{money(o.totalCents)}</span>
                    <StatusPill status={o.status} />
                  </>
                );
                return (
                  <li key={o.id}>
                    {admin ? (
                      <Link href={`/orders/${o.id}`} className="flex min-w-0 items-center gap-3 py-3 hover:opacity-80">
                        {row}
                      </Link>
                    ) : (
                      <div className="flex min-w-0 items-center gap-3 py-3">{row}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
