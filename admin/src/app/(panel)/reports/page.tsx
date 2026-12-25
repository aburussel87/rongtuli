'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ChipFilter, ListView, PageHeader, StatusPill, TableCard, useList } from '@/components/admin';
import { Briefcase, Bubble, Check, Close, Flag, Images, Mail, Menu, User } from '@/components/icons';
import { Tabs } from '@/components/ui';
import { humanize, REASON_LABEL, timeAgo } from '@/lib/format';

interface Report {
  id: string;
  targetType: string;
  targetLabel: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reporter: { username: string; displayName: string } | null;
  resolvedBy: { username: string } | null;
}

const TABS = [
  { value: 'OPEN', label: 'Open', icon: Flag },
  { value: 'RESOLVED', label: 'Resolved', icon: Check },
  { value: 'DISMISSED', label: 'Dismissed', icon: Close },
  { value: '', label: 'All', icon: Menu },
];

const TYPES = [
  { value: '', label: 'All', icon: Menu },
  { value: 'ARTWORK', label: 'Artworks', icon: Images },
  { value: 'COMMENT', label: 'Comments', icon: Bubble },
  { value: 'USER', label: 'Members', icon: User },
  { value: 'MESSAGE', label: 'Messages', icon: Mail },
  { value: 'JOB', label: 'Jobs', icon: Briefcase },
];

export default function ReportsPage() {
  const router = useRouter();
  const [status, setStatus] = useState('OPEN');
  const [targetType, setTargetType] = useState('');
  const q = useList<Report>('reports', '/admin/reports', { status, targetType });

  return (
    <div>
      <PageHeader title="Reports" note="Oldest first is fairest: work from the bottom up. Reviews are due within 48 hours." />
      <Tabs tabs={TABS} value={status} onChange={setStatus} />
      <ChipFilter label="Type" options={TYPES} value={targetType} onChange={setTargetType} />
      <ListView query={q}>
        {(rows) => (
          <TableCard empty={rows.length === 0}>
            <thead>
              <tr>
                <th>Reported</th>
                <th>Reason</th>
                <th>By</th>
                <th>When</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => router.push(`/reports/${r.id}`)}>
                  <td className="main">
                    <Link href={`/reports/${r.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                      {r.targetLabel}
                    </Link>
                    <span className="block text-xs font-normal text-muted">{humanize(r.targetType)}</span>
                  </td>
                  <td data-label="Reason">{REASON_LABEL[r.reason] ?? r.reason}</td>
                  <td data-label="By">{r.reporter ? `@${r.reporter.username}` : 'Deleted account'}</td>
                  <td data-label="When">{timeAgo(r.createdAt)}</td>
                  <td className="actions">
                    <StatusPill status={r.status} />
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
