'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, ErrorBox, Pagination, Stat } from '@/components/ui';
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
  PENDING: { label: 'On its way', tone: 'bg-primary-soft text-primary' },
  HELD: { label: 'On hold', tone: 'bg-warn-soft text-warn' },
  PAID: { label: 'Paid', tone: 'bg-good-soft text-good' },
  CANCELLED: { label: 'Cancelled', tone: 'bg-surface-2 text-muted' },
};

export function StudioPayouts() {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['payouts', page],
    queryFn: () => get<Paginated<Payout> & { totals: Record<string, number>; heldCents: number }>(`/studio/payouts${qs({ page, limit: 20 })}`),
    placeholderData: keepPreviousData,
  });
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const t = q.data.totals;
  return (
    <div>
      <h2 className="h2">Payouts</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Buyers pay first and Tulio holds the money. It is released to you when the buyer confirms, or when they stay silent long enough.{' '}
        <Link href="/legal/protect" className="link">
          How Tulio Protect works
        </Link>
      </p>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Held by Tulio" value={money(q.data.heldCents + (t.HELD ?? 0))} />
        <Stat label="On its way" value={money(t.PENDING ?? 0)} />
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
                      <td data-label="Fee">{p.feeCents ? `−${money(p.feeCents)}` : 'None'}</td>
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
      <Pagination page={page} totalPages={q.data.meta.totalPages} onChange={setPage} />
    </div>
  );
}
