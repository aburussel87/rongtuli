'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Fragment, useState } from 'react';
import { Empty, LoadMore, Loader } from '@/components/ui';
import { PromotedCard } from '@/features/promotions/promoted-card';
import { usePlacements } from '@/features/promotions/use-placements';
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

/** A paid placement after the 2nd, 7th and 12th post. */
const FIRST_AD = 1;
const AD_EVERY = 5;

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
  const promoted = usePlacements('feed');
  const promotedAfter = (i: number) => ((i - FIRST_AD) % AD_EVERY === 0 ? promoted[(i - FIRST_AD) / AD_EVERY] : undefined);
  const followsAnyone = feed.data?.pages[0]?.followsAnyone;

  return (
    <div className="grid grid-cols-1 gap-6 min-[1120px]:grid-cols-[minmax(0,680px)_minmax(300px,1fr)]">
      <div className="mx-auto w-full min-w-0 max-w-[680px] lg:mx-0 space-y-5">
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
        {posts.map((a, i) => {
          const p = promotedAfter(i);
          return (
            <Fragment key={a.id}>
              <FeedPost art={a} />
              {p && <PromotedCard p={p} wide />}
            </Fragment>
          );
        })}
        <LoadMore query={feed} />
      </div>
      <div className="hidden min-[1120px]:block">
        <RightRail />
      </div>
    </div>
  );
}
