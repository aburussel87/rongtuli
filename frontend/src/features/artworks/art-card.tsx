'use client';
import { Picture } from '@/components/picture';
import Link from 'next/link';
import { tilt } from '@/components/motion/tilt';
import { useHiddenWork } from '@/features/plan/use-hidden-work';
import { money } from '@/lib/format';
import type { ArtworkCard } from '@/lib/types';

/** A tile's height for its width: the picture's own, within limits. */
export const tileRatio = ({ image }: ArtworkCard) => Math.min(1.6, Math.max(0.6, image ? image.height / image.width : 1));

/** Explore/profile grid tile: image with a format badge, then title, artist and price. */
export function ArtCard({ art, showArtist = true, priceOnImage = false }: { art: ArtworkCard; showArtist?: boolean; priceOnImage?: boolean }) {
  const label = priceOnImage ? (art.priceFromCents !== null ? money(art.priceFromCents) : art.badge) : art.badge;
  const hidden = useHiddenWork(art);
  return (
    <Link href={`/art/${art.slug}`} className="reveal group block min-w-0">
      <div
        {...tilt}
        className="tilt relative overflow-hidden rounded-[1.25rem] bg-surface-2 shadow-[var(--shadow-soft)] group-hover:shadow-[var(--shadow-pop)]"
        style={{ aspectRatio: `1 / ${tileRatio(art)}` }}
      >
        {art.image && (
          <Picture src={art.image.url} alt={art.title} className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.06]" />
        )}
        <span className={`pill absolute ${priceOnImage ? 'bottom-3 left-3' : 'left-3 top-3'} bg-white/95 text-night shadow-sm`}>{label}</span>
        {hidden && <span className={`pill absolute left-3 ${priceOnImage ? 'top-3' : 'bottom-3'} bg-bad text-white`}>Hidden: plan not paid</span>}
        {art.status !== 'PUBLISHED' && (
          <span className="pill absolute right-3 top-3 bg-warn-soft text-warn">{art.status === 'DRAFT' ? 'Draft' : 'Removed'}</span>
        )}
      </div>
      {!priceOnImage && (
        <div className="mt-2 flex items-start justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink transition group-hover:text-primary">{art.title}</p>
            {showArtist && <p className="truncate text-xs text-muted">{art.artist.displayName}</p>}
          </div>
          {art.priceFromCents !== null && <p className="shrink-0 text-sm font-bold">{money(art.priceFromCents)}</p>}
        </div>
      )}
    </Link>
  );
}
