'use client';
import { useState } from 'react';
import { Filters, ListView, PageHeader, PersonLink, SearchField, StatusPill, TableCard, useDebounced, useList } from '@/components/admin';
import { Avatar } from '@/components/ui';
import { date } from '@/lib/format';
import { GrantDialog } from './grant-dialog';

interface PlanRow {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  jobCredits: number;
  plan: { status: 'FREE' | 'ACTIVE' | 'GRACE' | 'BASIC'; until: string | null; dueAt: string | null; cancelled: boolean };
}

const LABEL = { FREE: 'Free period', ACTIVE: 'Paid', GRACE: 'Payment due', BASIC: 'Free plan' };
const until = ({ status, until, dueAt }: PlanRow['plan']) => (status === 'GRACE' ? `Free plan from ${date(until)}` : until ? date(until) : dueAt ? `Due ${date(dueAt)}` : '—');

export function PlansView() {
  const [search, setSearch] = useState('');
  const [giving, setGiving] = useState<PlanRow | null>(null);
  const q = useList<PlanRow>('plans', '/admin/plans', { q: useDebounced(search) });
  return (
    <div>
      <PageHeader title="Artist plans" note="Everyone with artworks or open commissions. The price is set under Prices." />
      <Filters>
        <SearchField label="Search artists" placeholder="Search name or @username" value={search} onChange={setSearch} />
      </Filters>
      <ListView query={q}>
        {(rows) => (
          <TableCard empty={!rows.length}>
            <thead>
              <tr>
                <th>Artist</th>
                <th>Plan</th>
                <th>Until</th>
                <th>Job credits</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="main">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={a.displayName} username={a.username} url={a.avatarUrl} size={32} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{a.displayName}</span>
                        <span className="block truncate text-xs font-normal">
                          <PersonLink person={a} />
                        </span>
                      </span>
                    </span>
                  </td>
                  <td data-label="Plan">
                    <StatusPill status={a.plan.status} label={a.plan.cancelled ? `${LABEL[a.plan.status]}, cancelled` : LABEL[a.plan.status]} />
                  </td>
                  <td data-label="Until">{until(a.plan)}</td>
                  <td data-label="Job credits">{a.jobCredits}</td>
                  <td className="actions">
                    <button className="btn btn-soft btn-sm" onClick={() => setGiving(a)}>
                      Give
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableCard>
        )}
      </ListView>
      {giving && <GrantDialog artist={giving} onClose={() => setGiving(null)} />}
    </div>
  );
}
