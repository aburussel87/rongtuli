'use client';
import { useState } from 'react';
import { Filters, PageHeader, Pager, Select, StatusPill, TableCard, useList } from '@/components/admin';
import { ErrorBox, PageLoader } from '@/components/ui';
import { date, money } from '@/lib/format';

interface Row {
  id: string;
  number: number;
  title: string;
  status: string;
  quoteCents: number | null;
  startingPriceCents: number;
  dueDate: string | null;
  updatedAt: string;
  buyer: { username: string } | null;
  artist: { username: string } | null;
}

const STATUSES: [string, string][] = [
  ['', 'Any status'],
  ['REQUESTED', 'Requested'],
  ['QUOTED', 'Quoted'],
  ['IN_PROGRESS', 'In progress'],
  ['SKETCH_REVIEW', 'Sketch review'],
  ['COLOUR_PASS', 'Colour pass'],
  ['FINAL_PREVIEW', 'Final preview'],
  ['COMPLETED', 'Completed'],
  ['DISPUTED', 'Disputed'],
  ['CANCELLED', 'Cancelled'],
  ['DECLINED', 'Declined'],
];

export default function CommissionsPage() {
  const [status, setStatus] = useState('');
  const q = useList<Row>('commissions', '/admin/commissions', { status });
  return (
    <div>
      <PageHeader title="Commissions" sub="Read-only overview. Disputes about a commission are handled on the Disputes page." />
      <Filters>
        <Select label="Status" value={status} onChange={setStatus} options={STATUSES} />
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
                  <th>Commission</th>
                  <th>Buyer</th>
                  <th>Artist</th>
                  <th>Price</th>
                  <th>Due</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.data.map((c) => (
                  <tr key={c.id}>
                    <td className="main">
                      #{c.number} · {c.title}
                      <span className="block text-xs font-normal text-muted">Updated {date(c.updatedAt)}</span>
                    </td>
                    <td data-label="Buyer">@{c.buyer?.username ?? '—'}</td>
                    <td data-label="Artist">@{c.artist?.username ?? '—'}</td>
                    <td data-label="Price">{money(c.quoteCents ?? c.startingPriceCents)}</td>
                    <td data-label="Due">{date(c.dueDate)}</td>
                    <td className="actions">
                      <StatusPill status={c.status} />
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
