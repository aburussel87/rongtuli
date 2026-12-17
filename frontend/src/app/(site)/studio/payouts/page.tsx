'use client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, ErrorBox, PageLoader, Stat } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { date, money } from '@/lib/format';
import type { Paginated } from '@/lib/types';

interface Payout {
  id: string;
  orderId: string | null;
  commissionId: string | null;
  amountCents: number;
  feeCents: number;
  description: string;
  status: 'PENDING' | 'HELD' | 'PAID' | 'CANCELLED';
  availableAt: string;
  paidAt: string | null;
  createdAt: string;
}

const STATUS: Record<Payout['status'], { label: string; tone: string }> = {
  PENDING: { label: 'Scheduled', tone: 'bg-primary-soft text-primary' },
  HELD: { label: 'On hold', tone: 'bg-warn-soft text-warn' },
  PAID: { label: 'Paid', tone: 'bg-good-soft text-good' },
  CANCELLED: { label: 'Cancelled', tone: 'bg-surface-2 text-muted' },
};

export default function Payouts() {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['payouts', page],
    queryFn: () => get<Paginated<Payout> & { totals: Record<string, number> }>(`/studio/payouts${qs({ page, limit: 20 })}`),
    placeholderData: keepPreviousData,
  });
  if (q.isLoading) return <PageLoader />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const t = q.data.totals;
  return (
    <div>
      <h1 className="h1">Payouts</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Money from a sale is scheduled once the order is delivered and paid out a few days later. Payouts are paused while a support case is open.{' '}
        <Link href="/legal/selling#fees" className="link">
          Fees and timing
        </Link>
      </p>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Scheduled" value={money(t.PENDING ?? 0)} />
        <Stat label="On hold" value={money(t.HELD ?? 0)} />
        <Stat label="Paid to you" value={money(t.PAID ?? 0)} />
      </div>
      <div className="mt-6">
        {q.data.data.length === 0 ? (
          <Empty title="No payouts yet" body="When you make a sale or finish a commission, the payout appears here." />
        ) : (
          <div className="card stack-wrap p-2 sm:p-4">
            <table className="tbl stack">
              <thead>
                <tr>
                  <th>For</th>
                  <th>Fee</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.data.map((p) => {
                  const href = p.orderId ? `/studio/orders/${p.orderId}` : p.commissionId ? `/commissions/${p.commissionId}` : null;
                  return (
                    <tr key={p.id}>
                      <td className="main">
                        {href ? (
                          <Link href={href} className="font-semibold hover:underline">
                            {p.description}
                          </Link>
                        ) : (
                          p.description
                        )}
                      </td>
                      <td data-label="Fee">−{money(p.feeCents)}</td>
                      <td data-label="Amount" className="font-semibold">
                        {money(p.amountCents)}
                      </td>
                      <td data-label={p.status === 'PAID' ? 'Paid' : 'Available'}>{date(p.paidAt ?? p.availableAt)}</td>
                      <td className="actions">
                        <span className={`pill ${STATUS[p.status].tone}`}>{STATUS[p.status].label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {q.data.meta.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-sm">
          <button className="btn btn-soft btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span className="text-muted">
            Page {page} of {q.data.meta.totalPages}
          </span>
          <button className="btn btn-soft btn-sm" disabled={page >= q.data.meta.totalPages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
