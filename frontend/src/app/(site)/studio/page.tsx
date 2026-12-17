'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdultGate } from '@/components/actions';
import { ORDER_TONE } from '@/components/order-view';
import { Avatar, ErrorBox, PageLoader, Stat } from '@/components/ui';
import { get, patch } from '@/lib/api';
import { compact, date, money, ORDER_STATUS_LABEL, timeAgo } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { OrderStatus, Person } from '@/lib/types';

interface Summary {
  earnedThisMonthCents: number;
  pendingPayoutCents: number;
  ordersToShip: number;
  newCommissionRequests: number;
  profileViews30d: number;
  recentOrders: {
    id: string;
    number: number;
    status: OrderStatus;
    totalCents: number;
    createdAt: string;
    buyer: Person | null;
    items: { artworkTitle: string; listingName: string; type: string; quantity: number }[];
  }[];
  commissionRequests: {
    id: string;
    title: string;
    status: string;
    startingPriceCents: number;
    budgetCents: number | null;
    intendedUse: string;
    createdAt: string;
    buyer: Person | null;
  }[];
  commissions: { open: boolean; inProgress: number; slots: number; slotsOpen: number };
  adultConfirmed: boolean;
  artworks: Record<string, number>;
}

export default function StudioDashboard() {
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const { gate, dialog } = useAdultGate();
  const s = useQuery({ queryKey: ['studio', 'summary'], queryFn: () => get<Summary>('/studio/summary') });
  const toggle = useMutation({
    mutationFn: (open: boolean) => patch('/me/profile', { commissionsOpen: open }),
    onSuccess: (_d, open) => {
      toast(open ? 'You are now open for commissions' : 'Commissions closed', { tone: 'good' });
      void qc.invalidateQueries({ queryKey: ['studio'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });

  if (s.isLoading) return <PageLoader />;
  if (!s.data) return <ErrorBox error={s.error} />;
  const d = s.data;
  const published = d.artworks.PUBLISHED ?? 0;
  const drafts = d.artworks.DRAFT ?? 0;

  return (
    <div>
      <h1 className="h1">Dashboard</h1>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Earned this month" value={money(d.earnedThisMonthCents)} />
        <Stat label="Waiting to pay out" value={money(d.pendingPayoutCents)} />
        <Stat label="Orders to ship" value={d.ordersToShip} />
        <Stat label="Profile views (30 days)" value={compact(d.profileViews30d)} />
      </div>

      {published === 0 && (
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
        <section className="card min-w-0 p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="h2">Recent orders</h2>
            <Link href="/studio/orders" className="link text-sm">
              See all
            </Link>
          </div>
          {d.recentOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No orders yet. When someone buys your work it appears here.</p>
          ) : (
            <div className="stack-wrap">
              <table className="tbl stack">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Buyer</th>
                    <th>Date</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {d.recentOrders.map((o) => (
                    <tr key={o.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => router.push(`/studio/orders/${o.id}`)}>
                      <td className="main">
                        <Link href={`/studio/orders/${o.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                          {o.items[0]?.artworkTitle}
                        </Link>
                        <span className="block text-xs font-normal text-muted">
                          {o.items[0]?.listingName}
                          {o.items.length > 1 ? ` + ${o.items.length - 1} more` : ''}
                        </span>
                      </td>
                      <td data-label="Buyer">{o.buyer?.displayName ?? '—'}</td>
                      <td data-label="Date">{date(o.createdAt)}</td>
                      <td data-label="Total" className="font-semibold">
                        {money(o.totalCents)}
                      </td>
                      <td className="actions">
                        <span className={`pill ${ORDER_TONE[o.status]}`}>{ORDER_STATUS_LABEL[o.status]}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="h2">Commissions</h2>
                <p className="text-sm text-muted">
                  {d.commissions.inProgress} in progress · {d.commissions.slotsOpen} of {d.commissions.slots} slots open
                </p>
              </div>
              <label className="relative inline-flex cursor-pointer items-center" title="Taking commissions">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={d.commissions.open}
                  disabled={toggle.isPending}
                  onChange={(e) => {
                    const open = e.target.checked;
                    if (open) gate(() => toggle.mutate(true));
                    else toggle.mutate(false);
                  }}
                  aria-label="Taking commissions"
                />
                <span className="h-7 w-12 rounded-full bg-line transition peer-checked:bg-good peer-focus-visible:ring-2 peer-focus-visible:ring-primary" />
                <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
              </label>
            </div>
            <p className="mt-1 text-xs font-semibold">{d.commissions.open ? <span className="text-good">Taking commissions</span> : <span className="text-muted">Closed to new requests</span>}</p>

            <h3 className="mb-2 mt-5 text-sm font-bold">
              New requests {d.newCommissionRequests > 0 && <span className="pill ml-1 bg-warn-soft text-warn">{d.newCommissionRequests}</span>}
            </h3>
            {d.commissionRequests.length === 0 ? (
              <p className="text-sm text-muted">No requests waiting.</p>
            ) : (
              <ul className="space-y-2">
                {d.commissionRequests.map((c) => (
                  <li key={c.id}>
                    <Link href={`/commissions/${c.id}`} className="flex min-w-0 items-center gap-3 rounded-2xl p-2 transition hover:bg-surface-2">
                      {c.buyer && <Avatar name={c.buyer.displayName} username={c.buyer.username} url={c.buyer.avatarUrl} size={36} />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{c.title}</p>
                        <p className="truncate text-xs text-muted">
                          {c.buyer?.displayName} · {c.budgetCents ? `budget ${money(c.budgetCents)}` : `from ${money(c.startingPriceCents)}`} · {timeAgo(c.createdAt)}
                        </p>
                      </div>
                      <span className={`pill shrink-0 ${c.status === 'REQUESTED' ? 'bg-warn-soft text-warn' : 'bg-primary-soft text-primary'}`}>{c.status === 'REQUESTED' ? 'Reply' : 'Quoted'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/studio/commissions" className="btn btn-soft btn-sm mt-4 w-full">
              Packages and all commissions
            </Link>
          </section>

          {!d.adultConfirmed && (
            <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">Selling and commissions need you to confirm you're 18 or older. We'll ask when you first list something.</p>
          )}
        </div>
      </div>
      {dialog}
    </div>
  );
}
