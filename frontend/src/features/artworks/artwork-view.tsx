'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Empty } from '@/components/ui';
import { ApiError, get } from '@/lib/api';
import type { ArtworkDetail } from '@/lib/types';
import { ArtworkAbout } from './artwork-about';
import { ArtworkComments } from './artwork-comments';
import { ArtworkGallery } from './artwork-gallery';
import { SharedOriginal } from '@/features/ownership/shared-original';
import { MoreFromArtist } from './more-from-artist';
import { OwnedOriginal } from './owned-original';
import { OwnerTools } from './owner-tools';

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

  if (isLoading) return <PageSkeleton />;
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

        <ArtworkAbout art={art} selected={selected} onSelect={setListingId} />
      </div>

      <MoreFromArtist art={art} />
      <ArtworkComments art={art} />
    </div>
  );
}
