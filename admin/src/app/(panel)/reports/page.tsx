'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Filters, PageHeader, Pager, Select, StatusPill, TableCard, useList } from '@/components/admin';
import { ErrorBox, PageLoader } from '@/components/ui';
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

export default function ReportsPage() {
  const router = useRouter();
  const [status, setStatus] = useState('OPEN');
  const [targetType, setTargetType] = useState('');
  const q = useList<Report>('reports', '/admin/reports', { status, targetType });

  return (
    <div>
      <PageHeader title="Reports" sub="Oldest first is fairest: work from the bottom up. Reviews are due within 48 hours." />
      <Filters>
        <Select label="Status" value={status} onChange={setStatus} options={[['OPEN', 'Open'], ['RESOLVED', 'Resolved'], ['DISMISSED', 'Dismissed'], ['', 'All']]} />
        <Select
          label="Type"
          value={targetType}
          onChange={setTargetType}
          options={[['', 'All types'], ['ARTWORK', 'Artworks'], ['COMMENT', 'Comments'], ['USER', 'Members'], ['MESSAGE', 'Messages']]}
        />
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
                  <th>Reported</th>
                  <th>Reason</th>
                  <th>By</th>
                  <th>When</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.data.map((r) => (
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
            <Pager page={q.page} totalPages={q.data.meta.totalPages} total={q.data.meta.total} setPage={q.setPage} />
          </>
        )
      )}
    </div>
  );
}
