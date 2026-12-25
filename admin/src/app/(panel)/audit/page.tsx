'use client';
import { useState } from 'react';
import { Filters, ListView, PageHeader, SearchField, Select, TableCard, useDebounced, useList } from '@/components/admin';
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
  ['Dispute', 'Cases'],
  ['Order', 'Orders'],
  ['Payout', 'Payouts'],
  ['Pricing', 'Prices'],
  ['CreditPack', 'Credit packs'],
  ['Credits', 'Credits given'],
  ['Plan', 'Artist plans'],
  ['Promotion', 'Promotions'],
  ['Job', 'Jobs'],
  ['DiscountCode', 'Discount codes'],
  ['Settings', 'Announcement'],
];

export default function AuditPage() {
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const term = useDebounced(search);
  const q = useList<Log>('audit', '/audit', { q: term, entityType });
  return (
    <div>
      <PageHeader title="Audit log" note="Every change made by staff, newest first." />
      <Filters>
        <SearchField label="Search log" placeholder="Search summaries" value={search} onChange={setSearch} />
        <Select label="Area" value={entityType} onChange={setEntityType} options={ENTITIES} />
      </Filters>
      <ListView query={q}>
        {(rows) => (
          <TableCard empty={rows.length === 0}>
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
              {rows.map((l) => (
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
        )}
      </ListView>
    </div>
  );
}
