'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { Empty, ErrorBox, LoadMore } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { nextPage } from '@/lib/pagination';
import type { ArtworkCard, Paginated } from '@/lib/types';
import { Masonry } from './masonry';

export function SavedList() {
  const q = useInfiniteQuery({
    queryKey: ['saved'],
    queryFn: ({ pageParam }) => get<Paginated<ArtworkCard>>(`/me/saved${qs({ page: pageParam, limit: 24 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const items = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading) return <PageSkeleton />;
  return (
    <div>
      <PageHeader title="Saved" note="Art you bookmarked." />
      <ErrorBox error={q.error} />
      {items.length === 0 ? (
        <Empty title="Nothing saved yet" body="Tap the bookmark on any artwork to keep it here." action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />
      ) : (
        <Masonry items={items} priceOnImage />
      )}
      <LoadMore query={q} />
    </div>
  );
}
