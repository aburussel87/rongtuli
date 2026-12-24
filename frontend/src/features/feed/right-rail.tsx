'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { FooterLinks } from '@/components/layout/footer-links';
import { Avatar, SectionLoader } from '@/components/ui';
import { FollowButton } from '@/features/artists/follow-button';
import { get } from '@/lib/api';
import type { ArtworkCard } from '@/lib/types';
import type { ArtistRow } from './types';

export function RightRail() {
  const suggestions = useQuery({ queryKey: ['suggestions'], queryFn: () => get<ArtistRow[]>('/artists/suggestions') });
  const trending = useQuery({ queryKey: ['trending'], queryFn: () => get<ArtworkCard[]>('/artworks/trending') });
  return (
    <aside className="sticky top-24 space-y-4">
      {(suggestions.isLoading || trending.isLoading) && <SectionLoader label="Loading suggestions" />}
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
