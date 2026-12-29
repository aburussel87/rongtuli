'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Skeleton } from '@/components/skeleton';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Brush, Images, Star, Tag, User } from '@/components/icons';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Empty, LoadMore, Tabs } from '@/components/ui';
import { Masonry } from '@/features/artworks/masonry';
import { ReportButton } from '@/features/reports/report-button';
import { get, qs } from '@/lib/api';
import { nextPage } from '@/lib/pagination';
import type { ArtworkCard, Paginated, Profile } from '@/lib/types';
import { ArtistHeader } from './artist-header';
import { AboutTab, CommissionsTab } from './artist-tabs';
import { CommissionsCard } from './commissions-card';
import { ReviewList } from './review-list';

type Tab = 'works' | 'for-sale' | 'commissions' | 'reviews' | 'about';

export function ArtistView({ username }: { username: string }) {
  const [tab, setTab] = useState<Tab>('works');
  const profile = useQuery({ queryKey: ['profile', username], queryFn: () => get<Profile>(`/artists/${username}`) });
  const works = useInfiniteQuery({
    queryKey: ['profile-works', username, tab === 'for-sale' ? 'for-sale' : 'works'],
    queryFn: ({ pageParam }) =>
      get<Paginated<ArtworkCard>>(`/artists/${username}/artworks${qs({ tab: tab === 'for-sale' ? 'for-sale' : 'works', page: pageParam, limit: 18 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: tab === 'works' || tab === 'for-sale',
  });
  useEffect(() => {
    if (profile.data) document.title = `${profile.data.displayName} (@${profile.data.username}) · Tulio`;
  }, [profile.data]);

  if (profile.isLoading) return <PageSkeleton />;
  const p = profile.data;
  if (!p) return <Empty title="Artist not found" action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />;
  const items = works.data?.pages.flatMap((x) => x.data) ?? [];

  return (
    <div className="-mt-6">
      <ArtistHeader p={p} />

      <div className="mt-6">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'works', label: 'Works', icon: Images },
            { value: 'for-sale', label: 'For sale', icon: Tag },
            { value: 'commissions', label: 'Commissions', icon: Brush },
            { value: 'reviews', label: 'Reviews', icon: Star, count: p.stats.reviewCount },
            { value: 'about', label: 'About', icon: User },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="order-2 space-y-4 lg:order-1">
          <CommissionsCard p={p} />
          {p.stats.reviewCount > 0 && (
            <section className="card p-5">
              <h2 className="font-bold">Recent reviews</h2>
              <ReviewList username={p.username} limit={3} compactView />
            </section>
          )}
          {!p.isMe && (
            <div className="px-1">
              <ReportButton targetType="USER" targetId={p.id} label="Report this account" />
            </div>
          )}
        </aside>
        <div className="order-1 min-w-0 lg:order-2">
          {(tab === 'works' || tab === 'for-sale') &&
            (works.isLoading ? (
              <Skeleton of="cards" />
            ) : items.length === 0 ? (
              <Empty title={tab === 'for-sale' ? 'Nothing for sale right now' : 'No work posted yet'} />
            ) : (
              <>
                <Masonry items={items} showArtist={false} priceOnImage />
                <LoadMore query={works} />
              </>
            ))}
          {tab === 'commissions' && <CommissionsTab p={p} />}
          {tab === 'reviews' && <ReviewList username={p.username} limit={50} />}
          {tab === 'about' && <AboutTab p={p} />}
        </div>
      </div>
    </div>
  );
}
