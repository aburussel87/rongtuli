'use client';
import type { ReactNode } from 'react';
import { ErrorBox, PageLoader } from '@/components/ui';
import { Pager } from './pager';
import type { List } from './use-list';

/** A paged list: loading, trouble, the rows and the page buttons. */
export function ListView<T>({ query: q, children }: { query: List<T>; children: (rows: T[]) => ReactNode }) {
  return (
    <>
      <ErrorBox error={q.error} />
      {q.isLoading && <PageLoader />}
      {q.data && (
        <>
          {children(q.data.data)}
          <Pager page={q.page} totalPages={q.data.meta.totalPages} total={q.data.meta.total} setPage={q.setPage} />
        </>
      )}
    </>
  );
}
