'use client';
import Link from 'next/link';
import { Pill } from '@/components/ui';
import { OwnershipHistory } from '@/features/ownership/ownership-history';
import { ReportButton } from '@/features/reports/report-button';
import { CATEGORY_LABEL } from '@/lib/format';
import type { ArtworkDetail, Listing } from '@/lib/types';
import { ArtistLine } from './artist-line';
import { ArtworkSpecs } from './artwork-specs';
import { CommissionCallout } from './commission-callout';
import { LikeButton } from './like-button';
import { PurchasePanel } from './purchase-panel';

/** Everything beside the picture. `preview`: its artist looks at it before it is published. */
export function ArtworkAbout({ art, selected, onSelect, preview = false }: { art: ArtworkDetail; selected: Listing | null; onSelect: (listingId: string) => void; preview?: boolean }) {
  return (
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

      <ArtistLine artist={art.artist} preview={preview} />
      <PurchasePanel art={art} selected={selected} onSelect={onSelect} />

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
  );
}
