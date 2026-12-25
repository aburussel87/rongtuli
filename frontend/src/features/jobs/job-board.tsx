'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, ErrorBox, LoadMore, PageLoader } from '@/components/ui';
import { PromotedCard } from '@/features/promotions/promoted-card';
import { usePlacements } from '@/features/promotions/use-placements';
import { get, qs } from '@/lib/api';
import { CATEGORY_LABEL } from '@/lib/format';
import { nextPage } from '@/lib/pagination';
import type { Paginated } from '@/lib/types';
import { useDebounced } from '@/lib/use-debounced';
import { JobCard } from './job-card';
import type { Job } from './types';

const SORTS = { newest: 'Newest', budget: 'Highest budget', deadline: 'Closing soon' };

/** Every job artists can apply to, with promoted ones first. */
export function JobBoard() {
  const [text, setText] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const q = useDebounced(text.trim(), 300);
  const list = useInfiniteQuery({
    queryKey: ['jobs', 'board', q, category, sort],
    queryFn: ({ pageParam }) => get<Paginated<Job>>(`/jobs${qs({ q, category, sort, page: pageParam, limit: 20 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const promoted = usePlacements('jobs', { q, category });
  const shown = new Set(promoted.map((p) => p.job?.id));
  const jobs = (list.data?.pages.flatMap((p) => p.data) ?? []).filter((j) => !shown.has(j.id));
  return (
    <div>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:flex">
        <input className="field col-span-2 min-w-0 sm:flex-1" type="search" placeholder="Search jobs" aria-label="Search jobs" value={text} onChange={(e) => setText(e.target.value)} />
        <select className="field min-w-0 sm:w-44" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All kinds</option>
          {Object.entries(CATEGORY_LABEL).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
        <select className="field min-w-0 sm:w-44" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          {Object.entries(SORTS).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <ErrorBox error={list.error} />
      {list.isLoading ? (
        <PageLoader />
      ) : (
        <div className="space-y-4">
          {promoted.map((p) => (
            <PromotedCard key={p.id} p={p} wide />
          ))}
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
          {!jobs.length && !promoted.length && !list.error && (
            <Empty
              title={q || category ? 'No jobs match' : 'No open jobs yet'}
              body={q || category ? 'Try another word or kind of art.' : 'Need something drawn or painted? Posting is free.'}
              action={
                <Link href="/jobs/new" className="btn btn-primary">
                  Post a job
                </Link>
              }
            />
          )}
        </div>
      )}
      <LoadMore query={list} />
    </div>
  );
}
