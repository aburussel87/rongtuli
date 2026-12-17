'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Masonry } from '@/components/art-card';
import { RequireLogin } from '@/components/require-login';
import { Empty, ErrorBox, PageLoader } from '@/components/ui';
import { get, qs } from '@/lib/api';
import type { ArtworkCard, Paginated } from '@/lib/types';

function Saved() {
  const q = useInfiniteQuery({
    queryKey: ['saved'],
    queryFn: ({ pageParam }) => get<Paginated<ArtworkCard>>(`/me/saved${qs({ page: pageParam, limit: 24 })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });
  const items = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading) return <PageLoader />;
  return (
    <div>
      <h1 className="h1 mb-5">Saved</h1>
      <ErrorBox error={q.error} />
      {items.length === 0 ? (
        <Empty title="Nothing saved yet" body="Tap the bookmark on any artwork to keep it here." action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />
      ) : (
        <Masonry items={items} priceOnImage />
      )}
      {q.hasNextPage && (
        <div className="mt-6 text-center">
          <button className="btn btn-soft" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            Show more
          </button>
        </div>
      )}
    </div>
  );
}

export default function SavedPage() {
  return (
    <RequireLogin>
      <Saved />
    </RequireLogin>
  );
}
