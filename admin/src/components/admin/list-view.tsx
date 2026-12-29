'use client';
import type { ReactNode } from 'react';
import { ErrorBox } from '@/components/ui';
import { Skeleton, type Shape } from '@/components/skeleton';
import { Pager } from './pager';
import type { List } from './use-list';

/** A paged list: loading, trouble, the rows and the page buttons. */
export function ListView<T>({ query: q, shape = 'table', children }: { query: List<T>; shape?: Shape; children: (rows: T[]) => ReactNode }) {
  return (
    <>
      <ErrorBox error={q.error} />
      {q.isLoading && <Skeleton of={shape} />}
      {q.data && (
        <>
          {children(q.data.data)}
          <Pager page={q.page} totalPages={q.data.meta.totalPages} total={q.data.meta.total} setPage={q.setPage} />
        </>
      )}
    </>
  );
}
