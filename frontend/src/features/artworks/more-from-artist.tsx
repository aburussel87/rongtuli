'use client';
import Link from 'next/link';
import type { ArtworkDetail } from '@/lib/types';
import { ArtCard } from './art-card';

export function MoreFromArtist({ art }: { art: ArtworkDetail }) {
  if (art.moreFromArtist.length === 0) return null;
  return (
    <section className="mt-12">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="h2">More from {art.artist.displayName.split(' ')[0]}</h2>
        <Link href={`/@${art.artist.username}`} className="link text-sm">
          View profile
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {art.moreFromArtist.map((a) => (
          <ArtCard key={a.id} art={{ ...a, image: a.image && { ...a.image, width: 1, height: 1 } }} showArtist={false} />
        ))}
      </div>
    </section>
  );
}
