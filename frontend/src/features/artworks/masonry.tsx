'use client';
import type { ReactNode } from 'react';
import type { ArtworkCard } from '@/lib/types';
import { ArtCard } from './art-card';

/** `lead` goes before the artworks, in the same columns. */
export function Masonry({ items, lead, showArtist = true, priceOnImage = false }: { items: ArtworkCard[]; lead?: ReactNode; showArtist?: boolean; priceOnImage?: boolean }) {
  return (
    <div className="masonry">
      {lead}
      {items.map((a) => (
        <ArtCard key={a.id} art={a} showArtist={showArtist} priceOnImage={priceOnImage} />
      ))}
    </div>
  );
}
