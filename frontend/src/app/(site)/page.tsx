'use client';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { FollowButton } from '@/components/actions';
import { FeedPost } from '@/components/feed-post';
import { FooterLinks, useCounts } from '@/components/header';
import { Avatar, Empty, Spinner } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { useMe } from '@/lib/auth';
import type { ArtistSummary, ArtworkCard, Paginated } from '@/lib/types';
import { usePathname } from 'next/navigation';

type ArtistRow = ArtistSummary & { bio: string | null; followerCount: number; isFollowing: boolean };

function SideNav() {
  const pathname = usePathname();
  const counts = useCounts();
  const { me } = useMe();
  const items: [string, string, number?][] = [
    ['/', 'Feed'],
    ['/explore', 'Explore'],
    ['/following', 'Following'],
    ['/saved', 'Saved'],
    ['/cart', 'Cart', counts?.cart],
    ['/commissions', 'My commissions'],
    ['/messages', 'Messages', counts?.messages],
    ['/studio', 'Seller studio'],
  ];
  return (
    <nav aria-label="Your pages" className="sticky top-24 space-y-1">
      {items.map(([href, label, n]) => (
        <Link
          key={href}
          href={me || href === '/' || href === '/explore' ? href : `/login?next=${href}`}
          className={`flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-medium ${
            pathname === href ? 'bg-primary-soft font-semibold text-primary' : 'text-ink hover:bg-surface'
          }`}
        >
          {label}
          {!!n && <span className="rounded-full bg-[#e5542d] px-1.5 text-[11px] font-bold text-white">{n}</span>}
        </Link>
      ))}
    </nav>
  );
}

function OpenForCommissions() {
  const { data } = useQuery({
    queryKey: ['artists', 'open'],
    queryFn: () => get<Paginated<ArtistRow>>(`/artists${qs({ commissionsOpen: true, limit: 12 })}`),
  });
  if (!data?.data.length) return null;
  return (
    <section className="card px-4 py-4 sm:px-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold">Open for commissions</h2>
        <Link href="/explore?commissionsOpen=true" className="link text-xs">
          See all
        </Link>
      </div>
      <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
        {data.data.map((a) => (
          <Link key={a.id} href={`/@${a.username}`} className="flex w-16 shrink-0 flex-col items-center gap-1.5">
            <Avatar name={a.displayName} username={a.username} url={a.avatarUrl} size={52} ring />
            <span className="w-full truncate text-center text-[11px] text-muted">{a.displayName.split(' ')[0]} {a.displayName.split(' ')[1]?.[0] ?? ''}{a.displayName.split(' ')[1] ? '.' : ''}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function RightRail() {
  const suggestions = useQuery({ queryKey: ['suggestions'], queryFn: () => get<ArtistRow[]>('/artists/suggestions') });
  const trending = useQuery({ queryKey: ['trending'], queryFn: () => get<ArtworkCard[]>('/artworks/trending') });
  return (
    <aside className="sticky top-24 space-y-4">
      {!!suggestions.data?.length && (
        <section className="card p-4">
          <h2 className="mb-3 text-sm font-bold">Artists to follow</h2>
          <ul className="space-y-3">
            {suggestions.data.map((a) => (
              <li key={a.id} className="flex items-center gap-3">
                <Link href={`/@${a.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Avatar name={a.displayName} username={a.username} url={a.avatarUrl} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{a.displayName}</span>
                    <span className="block truncate text-xs text-muted">{a.location ?? `@${a.username}`}</span>
                  </span>
                </Link>
                <FollowButton username={a.username} following={false} className="btn btn-soft btn-sm h-8 px-3 text-xs" />
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!trending.data?.length && (
        <section className="card p-4">
          <h2 className="mb-3 text-sm font-bold">Trending this week</h2>
          <div className="grid grid-cols-3 gap-2">
            {trending.data.slice(0, 6).map((a) => (
              <Link key={a.id} href={`/art/${a.slug}`} className="aspect-square overflow-hidden rounded-xl bg-surface-2" title={a.title}>
                {a.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.image.url} alt={a.title} className="h-full w-full object-cover" loading="lazy" />
                )}
              </Link>
            ))}
          </div>
          <Link href="/explore" className="link mt-3 inline-block text-xs">
            Browse all of Explore
          </Link>
        </section>
      )}
      <FooterLinks className="px-1" />
    </aside>
  );
}

export default function FeedPage() {
  const { me } = useMe();
  const feed = useInfiniteQuery({
    queryKey: ['feed', me?.id ?? 'anon'],
    queryFn: ({ pageParam }) => get<Paginated<ArtworkCard> & { personalised: boolean }>(`/feed${qs({ page: pageParam, limit: 8 })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });
  const posts = feed.data?.pages.flatMap((p) => p.data) ?? [];
  const personalised = feed.data?.pages[0]?.personalised;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)_300px]">
      <div className="hidden lg:block">
        <SideNav />
      </div>
      <div className="mx-auto w-full min-w-0 max-w-[620px] space-y-5">
        {!me && (
          <section className="card overflow-hidden bg-[#2a2560] p-6 text-white">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Make it. Show it. Sell it.</h1>
            <p className="mt-2 max-w-md text-sm text-white/80">
              A home for independent artists. Share your work, sell originals and prints, and take commissions from people who love what you make.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/signup" className="btn btn-primary">
                Join Rongtuli
              </Link>
              <Link href="/explore" className="btn bg-white/10 text-white hover:bg-white/20">
                Explore art
              </Link>
            </div>
          </section>
        )}
        <OpenForCommissions />
        {me && personalised === false && posts.length > 0 && (
          <p className="rounded-2xl bg-primary-soft px-4 py-3 text-sm text-ink-2">
            You're not following anyone yet, so here's the newest work on Rongtuli. Follow artists to fill your feed.
          </p>
        )}
        {feed.isLoading && (
          <div className="flex justify-center py-16">
            <Spinner className="h-8 w-8" />
          </div>
        )}
        {!feed.isLoading && posts.length === 0 && (
          <Empty title="Nothing here yet" body="New work from artists you follow shows up here." action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />
        )}
        {posts.map((a) => (
          <FeedPost key={a.id} art={a} />
        ))}
        {feed.hasNextPage && (
          <div className="flex justify-center">
            <button className="btn btn-soft" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
              {feed.isFetchingNextPage ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </div>
      <div className="hidden xl:block">
        <RightRail />
      </div>
    </div>
  );
}
