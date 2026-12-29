'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import Link from 'next/link';
import { Avatar, BackLink, Busy, ErrorBox } from '@/components/ui';
import { DealHere } from '@/features/protect/deal-here';
import { ReportButton } from '@/features/reports/report-button';
import { useMe } from '@/lib/auth';
import { CATEGORY_LABEL, date, money } from '@/lib/format';
import { Applicants } from './applicants';
import { ApplyForm } from './apply-form';
import { JobFacts } from './job-facts';
import { APPLICATION_STATUS, jobStatus } from './job-status';
import type { JobDetail } from './types';
import { useJob, type JobActions } from './use-job';

export function JobView({ id }: { id: string }) {
  const { me } = useMe();
  const { query: q, act } = useJob(id);
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const job = q.data;
  const status = jobStatus(job);
  return (
    <div>
      <BackLink href="/jobs">Jobs</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="h1 min-w-0 break-words">{job.title}</h1>
        <span className={`pill ${status.tone}`}>{status.label}</span>
      </div>
      <p className="mt-1 text-sm text-muted">
        {CATEGORY_LABEL[job.category]} · posted {date(job.createdAt)}
      </p>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <JobFacts job={job} />
            <p className="mt-4 whitespace-pre-wrap break-words border-t border-line pt-4 text-ink-2">{job.description}</p>
          </section>
          {job.isPoster && <Applicants job={job} />}
        </div>
        <aside className="min-w-0 space-y-6">
          <section className="card flex items-center gap-3 p-5">
            <Avatar name={job.poster.displayName} username={job.poster.username} url={job.poster.avatarUrl} size={44} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{job.poster.displayName}</p>
              <p className="text-sm text-muted">{job.isPoster ? 'You posted this' : 'Posted this job'}</p>
            </div>
          </section>
          {job.isPoster ? <PosterTools job={job} act={act} /> : <ArtistSide job={job} act={act} loggedIn={!!me} />}
          <DealHere className="px-1" />
          {!job.isPoster && <ReportButton targetType="JOB" targetId={job.id} label="Report this job" />}
        </aside>
      </div>
    </div>
  );
}

function PosterTools({ job, act }: { job: JobDetail; act: JobActions }) {
  if (job.status === 'REMOVED') {
    return <p className="card p-5 text-sm">Moderators removed this job{job.removedNote ? `: ${job.removedNote}` : '.'}</p>;
  }
  if (job.status !== 'OPEN' && !job.canReopen) return null;
  const path = job.status === 'OPEN' ? 'close' : 'reopen';
  return (
    <section className="card space-y-3 p-5 text-sm">
      <p className="text-ink-2">{path === 'close' ? 'Closing stops new offers. You can open it again until its last day.' : 'Put this job back on the board to get more offers.'}</p>
      <ErrorBox error={act.error} />
      <button className="btn btn-soft w-full" disabled={act.isPending} onClick={() => act.mutate({ path })}>
        <Busy on={act.isPending}>{path === 'close' ? 'Close job' : 'Reopen job'}</Busy>
      </button>
      {job.acceptsApplications && (
        <Link href={`/studio/promote?job=${job.id}`} className="btn btn-ghost w-full">
          Promote this job
        </Link>
      )}
    </section>
  );
}

function ArtistSide({ job, act, loggedIn }: { job: JobDetail; act: JobActions; loggedIn: boolean }) {
  const mine = job.myApplication;
  if (mine) {
    const s = APPLICATION_STATUS[mine.status];
    return (
      <section className="card space-y-3 p-5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="h2">Your offer</h2>
          <span className={`pill ${s.tone}`}>{s.label}</span>
        </div>
        <p className="font-semibold">
          {money(mine.priceCents)}, finished by {date(mine.dueDate)}
        </p>
        <p className="whitespace-pre-wrap break-words text-ink-2">{mine.message}</p>
        <ErrorBox error={act.error} />
        {mine.commissionId && (
          <Link href={`/commissions/${mine.commissionId}`} className="btn btn-primary w-full">
            Open the commission
          </Link>
        )}
        {mine.status === 'SENT' && job.status === 'OPEN' && (
          <button className="btn btn-ghost w-full" disabled={act.isPending} onClick={() => act.mutate({ path: 'withdraw' })}>
            <Busy on={act.isPending}>Withdraw offer</Busy>
          </button>
        )}
      </section>
    );
  }
  if (!job.acceptsApplications) return <p className="card p-5 text-sm text-muted">This job doesn’t take new offers.</p>;
  if (!loggedIn) {
    return (
      <Link href={`/login?next=/jobs/${job.id}`} className="btn btn-primary w-full">
        Log in to apply
      </Link>
    );
  }
  return <ApplyForm job={job} act={act} />;
}
