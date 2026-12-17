'use client';
import { useState } from 'react';
import { Filters, PageHeader, Pager, Select, TableCard, useDebounced, useList } from '@/components/admin';
import { ErrorBox, PageLoader } from '@/components/ui';
import { dateTime } from '@/lib/format';

interface Log {
  id: string;
  username: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  ip: string | null;
  createdAt: string;
}

const ENTITIES: [string, string][] = [
  ['', 'Everything'],
  ['User', 'Members'],
  ['AdminUser', 'Staff accounts'],
  ['Artwork', 'Artworks'],
  ['Comment', 'Comments'],
  ['Report', 'Reports'],
  ['Dispute', 'Disputes'],
  ['Order', 'Orders'],
  ['Payout', 'Payouts'],
  ['DiscountCode', 'Discount codes'],
  ['Settings', 'Settings'],
];

export default function AuditPage() {
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const term = useDebounced(search);
  const q = useList<Log>('audit', '/audit', { q: term, entityType });
  return (
    <div>
      <PageHeader title="Audit log" sub="Every change made by staff, newest first." />
      <Filters>
        <input className="field sm:w-72" placeholder="Search summaries" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search log" />
        <Select label="Area" value={entityType} onChange={setEntityType} options={ENTITIES} />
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
                  <th>What</th>
                  <th>Who</th>
                  <th>Action</th>
                  <th>When</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {q.data.data.map((l) => (
                  <tr key={l.id}>
                    <td className="main break-words">{l.summary}</td>
                    <td data-label="Who">@{l.username}</td>
                    <td data-label="Action">
                      {l.action.toLowerCase()} · {l.entityType}
                    </td>
                    <td data-label="When">{dateTime(l.createdAt)}</td>
                    <td data-label="IP" className="font-mono text-xs">
                      {l.ip ?? '—'}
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
