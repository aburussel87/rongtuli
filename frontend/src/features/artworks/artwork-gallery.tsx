'use client';
import { Picture } from '@/components/picture';
import { useState } from 'react';
import { Download } from '@/components/icons';
import type { ArtworkDetail } from '@/lib/types';

/** The main image, with thumbnails when there is more than one. */
export function ArtworkGallery({ art }: { art: ArtworkDetail }) {
  const [imageIdx, setImageIdx] = useState(0);
  const image = art.images[imageIdx] ?? art.images[0];
  // The whole picture fits on the screen: this much goes to the header, the owner's bar above it and the thumbnails below.
  const taken = 9.5 + (art.isOwner ? 5 : 0) + (art.images.length > 1 ? 5.5 : 0);
  return (
    <div className="min-w-0">
      <div className="overflow-hidden rounded-[1.75rem] bg-surface-2 shadow-[var(--shadow-soft)]">
        {image && (
          <Picture src={image.url} alt={art.title} width={image.width} height={image.height} style={{ maxHeight: `max(16rem, calc(100dvh - ${taken}rem))` }} className="w-full object-contain" />
        )}
      </div>
      {image && art.freeDownload && !art.original && !art.listings.some((l) => l.type === 'DIGITAL') && (
        <a href={`/api/artworks/${art.id}/images/${image.id}/download`} download className="btn btn-soft btn-sm mt-3">
          <Download size={16} /> Free download
        </a>
      )}
      {art.images.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {art.images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => setImageIdx(i)}
              aria-label={`Image ${i + 1}`}
              className={`h-16 w-16 overflow-hidden rounded-2xl shadow-[var(--shadow-soft)] sm:h-20 sm:w-20 ${i === imageIdx ? 'ring-2 ring-primary ring-offset-2 ring-offset-page' : ''}`}
            >
              <Picture src={img.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
