'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Empty, PageLoader, Pill } from '@/components/ui';
import { ReportButton } from '@/features/reports/report-button';
import { ApiError, get } from '@/lib/api';
import { CATEGORY_LABEL } from '@/lib/format';
import type { ArtworkDetail } from '@/lib/types';
import { ArtistLine } from './artist-line';
import { ArtworkComments } from './artwork-comments';
import { ArtworkGallery } from './artwork-gallery';
import { ArtworkSpecs } from './artwork-specs';
import { CommissionCallout } from './commission-callout';
import { LikeButton } from './like-button';
import { OwnershipHistory } from '@/features/ownership/ownership-history';
import { SharedOriginal } from '@/features/ownership/shared-original';
import { MoreFromArtist } from './more-from-artist';
import { OwnedOriginal } from './owned-original';
import { OwnerTools } from './owner-tools';
import { PurchasePanel } from './purchase-panel';

export function ArtworkView({ slug }: { slug: string }) {
  const { data: art, error, isLoading } = useQuery({
    queryKey: ['artwork', slug],
    queryFn: () => get<ArtworkDetail>(`/artworks/${slug}`),
  });
  const [listingId, setListingId] = useState<string | null>(null);

  useEffect(() => {
    if (art && !listingId) setListingId(art.listings.find((l) => l.available)?.id ?? null);
    if (art) document.title = `${art.title} by ${art.artist.displayName} · Tulio`;
  }, [art, listingId]);

  if (isLoading) return <PageLoader />;
  if (error || !art) {
    const mature = error instanceof ApiError && error.status === 403;
    return (
      <Empty
        title={mature ? 'This work is marked mature' : 'Artwork not found'}
        body={mature ? 'Log in to view work marked as mature.' : 'It may have been removed or unpublished.'}
        action={mature ? <Link className="btn btn-primary" href={`/login?next=/art/${slug}`}>Log in</Link> : <Link className="btn btn-primary" href="/explore">Explore art</Link>}
      />
    );
  }

  const selected = art.listings.find((l) => l.id === listingId) ?? null;

  return (
    <div>
      {art.isOwner && <OwnerTools art={art} />}
      {art.original?.isMine && <OwnedOriginal art={art} />}
      {art.original?.sharedWithMe && <SharedOriginal art={art} />}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <ArtworkGallery art={art} />

        <div className="min-w-0">
          <p className="text-xs text-muted">
            <Link href="/explore" className="link">
              Explore
            </Link>{' '}
            /{' '}
            <Link href={`/explore?category=${art.category}`} className="hover:text-ink">
              {CATEGORY_LABEL[art.category]}
            </Link>{' '}
            / {art.title}
          </p>
          <h1 className="mt-2 break-words font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{art.title}</h1>
          {art.isMature && <Pill tone="warn">Mature</Pill>}

          <ArtistLine artist={art.artist} />
          <PurchasePanel art={art} selected={selected} onSelect={setListingId} />

          <div className="mt-4 flex items-center gap-2 text-sm text-muted">
            <LikeButton id={art.id} liked={art.liked} count={art.likeCount} />
            <span>{art.likeCount.toLocaleString()} likes</span>
            <span className="ml-auto">
              <ReportButton targetType="ARTWORK" targetId={art.id} />
            </span>
          </div>

          <ArtworkSpecs art={art} returnDays={selected?.returnDays} />

          {art.description && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-2">{art.description}</p>}
          {art.tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {art.tags.map((t) => (
                <Link key={t} href={`/explore?q=${encodeURIComponent(t)}`} className="pill bg-surface-2 text-ink-2 hover:bg-primary-soft">
                  #{t}
                </Link>
              ))}
            </div>
          )}

          {art.original && (art.isOwner || art.original.isMine) && <OwnershipHistory artworkId={art.id} />}
          {art.artist.commissionsOpen && !art.isOwner && <CommissionCallout artist={art.artist} />}
        </div>
      </div>

      <MoreFromArtist art={art} />
      <ArtworkComments art={art} />
    </div>
  );
}
