'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, LoadMore, Loader } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { nextPage } from '@/lib/pagination';
import type { Paginated } from '@/lib/types';
import { FeedPost } from './feed-post';
import { OpenForCommissions } from './open-for-commissions';
import { RightRail } from './right-rail';
import type { FeedArt } from './types';
import { currentVisit } from './visit';
import { WelcomeBanner } from './welcome-banner';

export function FeedView() {
  const { me } = useMe();
  const [visit] = useState(currentVisit);
  const feed = useInfiniteQuery({
    queryKey: ['feed', me?.id ?? 'anon', visit.load],
    queryFn: ({ pageParam }) => get<Paginated<FeedArt> & { followsAnyone: boolean }>(`/feed${qs({ page: pageParam, limit: 8, ...visit })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  // New work arriving on top can push a post onto the next page: show each once.
  const posts = [...new Map(feed.data?.pages.flatMap((p) => p.data).map((a) => [a.id, a])).values()];
  const followsAnyone = feed.data?.pages[0]?.followsAnyone;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="mx-auto w-full min-w-0 max-w-[620px] space-y-5">
        {!me && <WelcomeBanner />}
        <OpenForCommissions />
        {me && followsAnyone === false && posts.length > 0 && (
          <p className="rounded-2xl bg-primary-soft px-4 py-3 text-sm text-ink-2">
            Follow artists and like the art you enjoy. Your feed learns from it and shows you more of the same.
          </p>
        )}
        {feed.isLoading && (
          <div className="flex justify-center py-16">
            <Loader />
          </div>
        )}
        {!feed.isLoading && posts.length === 0 && (
          <Empty title="Nothing here yet" body="New work from artists you follow shows up here." action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />
        )}
        {posts.map((a) => (
          <FeedPost key={a.id} art={a} />
        ))}
        <LoadMore query={feed} />
      </div>
      <div className="hidden xl:block">
        <RightRail />
      </div>
    </div>
  );
}
