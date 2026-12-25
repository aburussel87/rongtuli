'use client';
import { Picture } from '@/components/picture';
import Link from 'next/link';
import { useState } from 'react';
import { Bubble } from '@/components/icons';
import { Avatar, Pill } from '@/components/ui';
import { FollowButton } from '@/features/artists/follow-button';
import { LikeButton } from '@/features/artworks/like-button';
import { SaveButton } from '@/features/artworks/save-button';
import { listingLabel, money, timeAgo } from '@/lib/format';
import type { FeedArt } from './types';
import { useSeen } from './visit';

export function FeedPost({ art }: { art: FeedArt }) {
  const [likes, setLikes] = useState(art.likeCount);
  const ratio = art.image ? art.image.height / art.image.width : 1;
  // Kept for the whole visit, so following from here shows "Following" instead of moving the post.
  const [suggested] = useState(art.suggested);
  const post = useSeen<HTMLElement>(art.id);
  return (
    <article ref={post} className="card reveal overflow-hidden">
      {suggested && <p className="px-4 pt-3 text-xs font-semibold text-muted sm:px-5">Suggested for you</p>}
      <header className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <Link href={`/@${art.artist.username}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={art.artist.displayName} username={art.artist.username} url={art.artist.avatarUrl} size={36} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{art.artist.displayName}</span>
            <span className="block truncate text-xs text-muted">
              @{art.artist.username}
              {art.publishedAt && ` · ${timeAgo(art.publishedAt)}`}
            </span>
          </span>
        </Link>
        {suggested && <FollowButton username={art.artist.username} following={false} className="btn btn-soft btn-sm h-8 shrink-0 px-3 text-xs" />}
        {!suggested && art.artist.commissionsOpen && (
          <Link href={`/commission/${art.artist.username}`} className="shrink-0">
            <Pill tone="good">Commissions open</Pill>
          </Link>
        )}
      </header>
      <Link href={`/art/${art.slug}`} className="group block overflow-hidden bg-surface-2" style={{ aspectRatio: `1 / ${Math.min(1.35, Math.max(0.56, ratio))}` }}>
        {art.image && (
          <Picture src={art.image.url} alt={art.title} className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04]" />
        )}
      </Link>
      <div className="px-4 pb-4 pt-2 sm:px-5">
        <div className="flex items-center gap-1">
          <LikeButton id={art.id} liked={art.liked} count={art.likeCount} onChange={(_l, c) => setLikes(c)} />
          <Link href={`/art/${art.slug}#comments`} className="rounded-full p-1.5 hover:bg-surface-2" aria-label="Comments">
            <Bubble size={22} />
          </Link>
          <SaveButton id={art.id} saved={art.saved} />
          {art.primaryListing && (
            <Link
              href={`/art/${art.slug}`}
              className="ml-auto inline-flex min-w-0 items-center gap-1 truncate rounded-full bg-ink px-3.5 py-1.5 text-xs text-white shadow-[0_8px_18px_-8px_rgb(30_26_61/0.7)] sm:text-[13px]"
            >
              <b>{money(art.primaryListing.priceCents)}</b>
              <span className="truncate opacity-80">· {listingLabel(art.primaryListing)}</span>
            </Link>
          )}
        </div>
        <p className="mt-1 text-xs font-bold">{likes.toLocaleString()} likes</p>
        <p className="mt-0.5 text-sm">
          <Link href={`/art/${art.slug}`} className="font-bold hover:underline">
            {art.title}
          </Link>
          <span className="text-muted"> · {art.medium}</span>
        </p>
        {art.description && <p className="mt-1 line-clamp-3 text-sm text-ink-2">{art.description}</p>}
        {art.commentCount > 0 && (
          <Link href={`/art/${art.slug}#comments`} className="mt-1 inline-block text-xs text-muted hover:text-ink">
            View all {art.commentCount} comments
          </Link>
        )}
      </div>
    </article>
  );
}
