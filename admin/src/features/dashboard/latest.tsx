import Link from 'next/link';
import type { ReactNode } from 'react';
import { StatusPill } from '@/components/admin';
import { money, ORDER_STATUS_LABEL, REASON_LABEL, timeAgo } from '@/lib/format';
import type { Dashboard } from '@/lib/use-dashboard';

function Latest({ title, href, all, empty, children }: { title: string; href: string; all: string; empty: string; children: ReactNode[] }) {
  return (
    <section className="card min-w-0 p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="h2">{title}</h2>
        <Link href={href} className="link shrink-0 text-sm">
          {all}
        </Link>
      </div>
      {children.length ? <ul className="divide-y divide-line">{children}</ul> : <p className="py-6 text-center text-sm text-muted">{empty}</p>}
    </section>
  );
}

const row = 'flex min-w-0 items-center gap-3 py-3 transition hover:opacity-75';

export const LatestReports = ({ reports }: { reports: Dashboard['recentReports'] }) => (
  <Latest title="Latest reports" href="/reports" all="All reports" empty="No open reports. Nice.">
    {reports.map((r) => (
      <li key={r.id}>
        <Link href={`/reports/${r.id}`} className={row}>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{r.targetLabel}</span>
            <span className="block text-xs text-muted">{timeAgo(r.createdAt)}</span>
          </span>
          <span className="pill shrink-0 bg-warn-soft text-warn">{REASON_LABEL[r.reason] ?? r.reason}</span>
        </Link>
      </li>
    ))}
  </Latest>
);

export const LatestOrders = ({ orders }: { orders: Dashboard['recentOrders'] }) => (
  <Latest title="Latest orders" href="/orders" all="All orders" empty="No orders yet.">
    {orders.map((o) => (
      <li key={o.id}>
        <Link href={`/orders/${o.id}`} className={row}>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">
              #{o.number} · {o.items[0]?.artworkTitle}
            </span>
            <span className="block truncate text-xs text-muted">
              @{o.buyer?.username ?? '—'} → @{o.seller?.username ?? '—'} · {timeAgo(o.createdAt)}
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold">{money(o.totalCents)}</span>
          <StatusPill status={o.status} label={ORDER_STATUS_LABEL[o.status]} />
        </Link>
      </li>
    ))}
  </Latest>
);
