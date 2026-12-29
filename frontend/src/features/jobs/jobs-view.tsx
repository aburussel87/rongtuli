'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Briefcase, Pencil, Search, Upload } from '@/components/icons';
import { PageHeader } from '@/components/layout/page-header';
import { Tabs } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { LearnLink } from '@/features/learn/learn-link';
import { JobBoard } from './job-board';
import { MyJobsList } from './my-jobs-list';

type Tab = 'board' | 'posted' | 'applied';

export function JobsView() {
  const { me } = useMe();
  const router = useRouter();
  const tab = (useSearchParams().get('tab') as Tab | null) ?? 'board';
  return (
    <div>
      <PageHeader
        title="Jobs"
        note={
          <>
            Describe the art you need for free, and let artists come to you. <LearnLink about="jobs" />
          </>
        }
        action={
          <Link href={me ? '/jobs/new' : '/login?next=/jobs/new'} className="btn btn-primary btn-sm">
            <Pencil size={16} /> Post a job
          </Link>
        }
      />
      {me && (
        <Tabs<Tab>
          tabs={[
            { value: 'board', label: 'Open jobs', icon: Search },
            { value: 'posted', label: 'My posts', icon: Briefcase },
            { value: 'applied', label: 'My applications', icon: Upload },
          ]}
          value={tab}
          onChange={(v) => router.replace(v === 'board' ? '/jobs' : `/jobs?tab=${v}`, { scroll: false })}
        />
      )}
      {!me || tab === 'board' ? <JobBoard /> : <MyJobsList kind={tab} />}
    </div>
  );
}
