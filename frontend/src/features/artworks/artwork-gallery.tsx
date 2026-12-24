'use client';
import { useState } from 'react';
import type { ArtworkDetail } from '@/lib/types';

/** The main image, with thumbnails when there is more than one. */
export function ArtworkGallery({ art }: { art: ArtworkDetail }) {
  const [imageIdx, setImageIdx] = useState(0);
  const image = art.images[imageIdx] ?? art.images[0];
  return (
    <div className="min-w-0">
      <div className="overflow-hidden rounded-[1.75rem] bg-surface-2 shadow-[var(--shadow-soft)]">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image.url} alt={art.title} className="max-h-[78vh] w-full object-contain" />
        )}
      </div>
      {art.images.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {art.images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => setImageIdx(i)}
              aria-label={`Image ${i + 1}`}
              className={`h-16 w-16 overflow-hidden rounded-2xl shadow-[var(--shadow-soft)] sm:h-20 sm:w-20 ${i === imageIdx ? 'ring-2 ring-primary ring-offset-2 ring-offset-page' : ''}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
