'use client';
import { Skeleton } from '@/components/skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Empty, ErrorBox } from '@/components/ui';
import { get } from '@/lib/api';
import { JobCard } from './job-card';
import { APPLICATION_STATUS } from './job-status';
import type { MyJobs } from './types';

/** Jobs I posted, or jobs I applied to. */
export function MyJobsList({ kind }: { kind: 'posted' | 'applied' }) {
  const q = useQuery({ queryKey: ['jobs', 'mine'], queryFn: () => get<MyJobs>('/jobs/mine') });
  if (q.isLoading) return <Skeleton of="jobs" />;
  if (!q.data) return <ErrorBox error={q.error} />;
  if (!q.data[kind].length) {
    return kind === 'posted' ? (
      <Empty title="You haven’t posted a job" body="Describe what you need, set a budget, and artists apply." action={<Link href="/jobs/new" className="btn btn-primary">Post a job</Link>} />
    ) : (
      <Empty title="No applications yet" body="Find a job that fits you and send your offer." action={<Link href="/jobs" className="btn btn-primary">See open jobs</Link>} />
    );
  }
  return (
    <div className="space-y-4">
      {kind === 'posted'
        ? q.data.posted.map((j) => <JobCard key={j.id} job={j} />)
        : q.data.applied.map((a) => {
            const s = APPLICATION_STATUS[a.status];
            return <JobCard key={a.id} job={a.job} badge={<span className={`pill shrink-0 ${s.tone}`}>{s.label}</span>} />;
          })}
    </div>
  );
}
