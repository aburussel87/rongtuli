'use client';
import Link from 'next/link';
import { money } from '@/lib/format';
import type { ArtworkCard } from '@/lib/types';

/** Explore/profile grid tile: image with a format badge, then title, artist and price. */
export function ArtCard({ art, showArtist = true, priceOnImage = false }: { art: ArtworkCard; showArtist?: boolean; priceOnImage?: boolean }) {
  const ratio = art.image ? art.image.height / art.image.width : 1;
  const label = priceOnImage ? (art.priceFromCents !== null ? money(art.priceFromCents) : art.badge) : art.badge;
  return (
    <Link href={`/art/${art.slug}`} className="group block min-w-0">
      <div
        className="relative overflow-hidden rounded-[1.25rem] bg-surface-2 shadow-[var(--shadow-soft)] transition group-hover:-translate-y-0.5 group-hover:shadow-[var(--shadow-pop)]"
        style={{ aspectRatio: `1 / ${Math.min(1.6, Math.max(0.6, ratio))}` }}
      >
        {art.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={art.image.url} alt={art.title} loading="lazy" className="h-full w-full object-cover" />
        )}
        <span className={`pill absolute ${priceOnImage ? 'bottom-3 left-3' : 'left-3 top-3'} bg-white/95 text-ink shadow-sm`}>{label}</span>
        {art.status !== 'PUBLISHED' && (
          <span className="pill absolute right-3 top-3 bg-warn-soft text-warn">{art.status === 'DRAFT' ? 'Draft' : 'Removed'}</span>
        )}
      </div>
      {!priceOnImage && (
        <div className="mt-2 flex items-start justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">{art.title}</p>
            {showArtist && <p className="truncate text-xs text-muted">{art.artist.displayName}</p>}
          </div>
          {art.priceFromCents !== null && <p className="shrink-0 text-sm font-bold">{money(art.priceFromCents)}</p>}
        </div>
      )}
    </Link>
  );
}

export function Masonry({ items, showArtist = true, priceOnImage = false }: { items: ArtworkCard[]; showArtist?: boolean; priceOnImage?: boolean }) {
  return (
    <div className="masonry">
      {items.map((a) => (
        <ArtCard key={a.id} art={a} showArtist={showArtist} priceOnImage={priceOnImage} />
      ))}
    </div>
  );
}
