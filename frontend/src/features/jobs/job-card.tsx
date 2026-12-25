'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Avatar } from '@/components/ui';
import { CATEGORY_LABEL, timeAgo } from '@/lib/format';
import { JobFacts } from './job-facts';
import { jobStatus } from './job-status';
import type { Job } from './types';

/** One job in a list. `badge` replaces its status pill. */
export function JobCard({ job, badge, onOpen }: { job: Job; badge?: ReactNode; onOpen?: () => void }) {
  const status = jobStatus(job);
  return (
    <Link href={`/jobs/${job.id}`} onClick={onOpen} className="card group block min-w-0 p-4 transition duration-300 hover:-translate-y-0.5 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words font-display font-bold leading-snug group-hover:text-primary sm:text-lg">{job.title}</h3>
        {badge ?? <span className={`pill shrink-0 ${status.tone}`}>{status.label}</span>}
      </div>
      <p className="mt-1.5 line-clamp-2 break-words text-sm text-ink-2">{job.description}</p>
      <div className="mt-3">
        <JobFacts job={job} />
      </div>
      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs text-muted">
        <Avatar name={job.poster.displayName} username={job.poster.username} url={job.poster.avatarUrl} size={22} />
        <span className="truncate">
          {job.poster.displayName} · {CATEGORY_LABEL[job.category]} · {timeAgo(job.createdAt)}
        </span>
      </div>
    </Link>
  );
}
