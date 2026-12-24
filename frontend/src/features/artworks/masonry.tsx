'use client';
import type { ArtworkCard } from '@/lib/types';
import { ArtCard } from './art-card';

export function Masonry({ items, showArtist = true, priceOnImage = false }: { items: ArtworkCard[]; showArtist?: boolean; priceOnImage?: boolean }) {
  return (
    <div className="masonry">
      {items.map((a) => (
        <ArtCard key={a.id} art={a} showArtist={showArtist} priceOnImage={priceOnImage} />
      ))}
    </div>
  );
}
