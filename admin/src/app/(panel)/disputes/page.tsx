'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Filters, PageHeader, Pager, Select, StatusPill, TableCard, useList } from '@/components/admin';
import { ErrorBox, PageLoader } from '@/components/ui';
import { money, timeAgo } from '@/lib/format';

interface Row {
  id: string;
  status: string;
  reason: string;
  createdAt: string;
  openedBy: { username: string } | null;
  order: { number: number; totalCents: number } | null;
  commission: { number: number; title: string; quoteCents: number | null } | null;
}

export default function DisputesPage() {
  const router = useRouter();
  const [status, setStatus] = useState('OPEN');
  const q = useList<Row>('disputes', '/admin/disputes', { status });
  return (
    <div>
      <PageHeader title="Disputes" sub="Cases should be decided within 5 business days. Payouts stay on hold until then." />
      <Filters>
        <Select label="Status" value={status} onChange={setStatus} options={[['OPEN', 'Open'], ['REFUNDED', 'Refunded'], ['PARTIAL_REFUND', 'Partly refunded'], ['RELEASED', 'Released'], ['', 'All']]} />
      </Filters>
      <ErrorBox error={q.error} />
      {q.isLoading ? (
        <PageLoader />
      ) : (
        q.data && (
          <>
            <TableCard empty={q.data.data.length === 0}>
              <thead>
                <tr>
                  <th>About</th>
                  <th>Opened by</th>
                  <th>Amount</th>
                  <th>When</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.data.map((d) => (
                  <tr key={d.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => router.push(`/disputes/${d.id}`)}>
                    <td className="main">
                      <Link href={`/disputes/${d.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                        {d.order ? `Order #${d.order.number}` : d.commission ? `Commission #${d.commission.number}: ${d.commission.title}` : 'Case'}
                      </Link>
                      <span className="block truncate text-xs font-normal text-muted">{d.reason}</span>
                    </td>
                    <td data-label="Opened by">@{d.openedBy?.username ?? '—'}</td>
                    <td data-label="Amount">{money(d.order?.totalCents ?? d.commission?.quoteCents)}</td>
                    <td data-label="When">{timeAgo(d.createdAt)}</td>
                    <td className="actions">
                      <StatusPill status={d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableCard>
            <Pager page={q.page} totalPages={q.data.meta.totalPages} total={q.data.meta.total} setPage={q.setPage} />
          </>
        )
      )}
    </div>
  );
}
