'use client';
import { useState } from 'react';
import { ListView, PageHeader, StatusPill, TableCard, useList } from '@/components/admin';
import { Brush, Check, Close, Mail, Menu, Shield } from '@/components/icons';
import { Tabs } from '@/components/ui';
import { formLabel, stateLabel, type WorkForm } from '@/features/commissions/words';
import { date, money } from '@/lib/format';

interface Row {
  id: string;
  number: number;
  title: string;
  status: string;
  quoteCents: number | null;
  startingPriceCents: number;
  paidCents: number;
  form: WorkForm;
  dueDate: string | null;
  /** The last day to work: the due date without the delivery days. */
  workDueDate: string | null;
  incompleteAt: string | null;
  previewDeliveredAt: string | null;
  updatedAt: string;
  buyer: { username: string } | null;
  artist: { username: string } | null;
}

const TABS = [
  { value: '', label: 'All', icon: Menu },
  { value: 'requests', label: 'Requests', icon: Mail },
  { value: 'working', label: 'In progress', icon: Brush },
  { value: 'cases', label: 'Case open', icon: Shield },
  { value: 'confirmed', label: 'Confirmed', icon: Check },
  { value: 'stopped', label: 'Stopped', icon: Close },
];

/** Paid, and not yet released to the artist or refunded. */
const HELD = ['IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS', 'FINAL_PREVIEW', 'DISPUTED'];

export default function CommissionsPage() {
  const [group, setGroup] = useState('');
  const q = useList<Row>('commissions', '/admin/commissions', { group });
  return (
    <div>
      <PageHeader title="Commissions" note="Read-only overview. Disagreements are handled under Cases." />
      <Tabs tabs={TABS} value={group} onChange={setGroup} />
      <ListView query={q}>
        {(rows) => (
          <TableCard empty={rows.length === 0}>
            <thead>
              <tr>
                <th>Commission</th>
                <th>Kind</th>
                <th>Buyer</th>
                <th>Artist</th>
                <th>Price</th>
                <th>Held</th>
                <th>Due</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="main">
                    #{c.number} · {c.title}
                    <span className="block text-xs font-normal text-muted">Updated {date(c.updatedAt)}</span>
                  </td>
                  <td data-label="Kind">{formLabel(c.form)}</td>
                  <td data-label="Buyer">@{c.buyer?.username ?? '—'}</td>
                  <td data-label="Artist">@{c.artist?.username ?? '—'}</td>
                  <td data-label="Price">{money(c.quoteCents ?? c.startingPriceCents)}</td>
                  <td data-label="Held">{HELD.includes(c.status) ? money(c.paidCents) : '—'}</td>
                  <td data-label="Due">
                    {date(c.dueDate)}
                    {c.form === 'HARD_COPY' && c.workDueDate && <span className="block text-xs text-muted">Sent by {date(c.workDueDate)}</span>}
                  </td>
                  <td className="actions">
                    <StatusPill status={c.status} label={stateLabel(c)} />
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
