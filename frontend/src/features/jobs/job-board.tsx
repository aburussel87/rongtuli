'use client';
import { Skeleton } from '@/components/skeleton';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, ErrorBox, LoadMore } from '@/components/ui';
import { PromotedCard } from '@/features/promotions/promoted-card';
import { usePlacements } from '@/features/promotions/use-placements';
import { get, qs } from '@/lib/api';
import { CATEGORY_LABEL } from '@/lib/format';
import { nextPage } from '@/lib/pagination';
import type { Paginated } from '@/lib/types';
import { useDebounced } from '@/lib/use-debounced';
import { FormIcon } from '@/features/posting/form-bar';
import { formLabel, type Form } from '@/features/posting/words';
import { JobCard } from './job-card';
import type { Job } from './types';

const SORTS = { newest: 'Newest', budget: 'Highest budget', deadline: 'Closing soon' };

/** Every job artists can apply to, with promoted ones first. */
export function JobBoard() {
  const [text, setText] = useState('');
  const [category, setCategory] = useState('');
  const [form, setForm] = useState<Form | ''>('');
  const [sort, setSort] = useState('newest');
  const q = useDebounced(text.trim(), 300);
  const list = useInfiniteQuery({
    queryKey: ['jobs', 'board', q, category, form, sort],
    queryFn: ({ pageParam }) => get<Paginated<Job>>(`/jobs${qs({ q, category, form, sort, page: pageParam, limit: 20 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const placed = usePlacements('jobs', { q, category });
  const promoted = form ? placed.filter((p) => p.job?.form === form) : placed;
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
      <div className="-mt-2 mb-5 flex gap-2" role="group" aria-label="Hard copy or digital">
        {(['', 'HARD_COPY', 'DIGITAL'] as const).map((v) => (
          <button key={v} type="button" aria-pressed={form === v} className={`chip gap-1.5 ${form === v ? 'chip-on' : ''}`} onClick={() => setForm(v)}>
            {v && <FormIcon form={v} size={16} />} {v ? formLabel(v) : 'All'}
          </button>
        ))}
      </div>
      <ErrorBox error={list.error} />
      {list.isLoading ? (
        <Skeleton of="jobs" />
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
              title={q || category || form ? 'No jobs match' : 'No open jobs yet'}
              body={q || category || form ? 'Try another word or kind of art.' : 'Need something drawn or painted? Posting is free.'}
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
