/* Copied from frontend/src/components/ui/load-more.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useEffect, useRef } from 'react';
import { Loader } from '../loader';

/** The parts of a TanStack infinite query this needs. */
interface MoreQuery {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => unknown;
}

/** Start loading this far before the end, so scrolling rarely has to wait. */
const AHEAD = '700px';

/** Put after an endless list: loads the next page by itself as the reader gets near the end. */
export function LoadMore({ query }: { query: MoreQuery }) {
  const end = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = query;
  const fetchNext = useRef(query.fetchNextPage);
  useEffect(() => {
    fetchNext.current = query.fetchNextPage;
  });
  const waiting = hasNextPage && !isFetchingNextPage && !isFetchNextPageError;
  useEffect(() => {
    if (!waiting || !end.current) return;
    // Observing again after each page also covers a page too short to push the end off screen.
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && void fetchNext.current(), { rootMargin: AHEAD });
    seen.observe(end.current);
    return () => seen.disconnect();
  }, [waiting]);
  if (!hasNextPage) return null;
  return (
    <div ref={end} className="flex min-h-20 items-center justify-center py-4">
      {isFetchNextPageError ? (
        <button type="button" className="btn btn-soft" onClick={() => query.fetchNextPage()}>
          Couldn&apos;t load more. Try again
        </button>
      ) : (
        isFetchingNextPage && <Loader size="sm" label="Loading more" />
      )}
    </div>
  );
}
