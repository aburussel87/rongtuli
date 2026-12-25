'use client';
import { Children, type ReactNode } from 'react';
import type { ArtworkCard } from '@/lib/types';
import { useWidth } from '@/lib/use-width';
import { ArtCard, tileRatio } from './art-card';

const IDEAL_COLUMN = 250;
/** Heights as a share of the column's width: the text under a picture, and a card of unknown height. */
const CAPTION = 0.25;
const LEAD = 1.3;

/**
 * Cards of different heights in even columns, each going to the shortest one so far. Not CSS
 * columns: with a few cards those pile them up in one column and let them run out of the box.
 * `lead` goes before the artworks, in the same columns.
 */
export function Masonry({ items, lead, showArtist = true, priceOnImage = false }: { items: ArtworkCard[]; lead?: ReactNode; showArtist?: boolean; priceOnImage?: boolean }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const columns = Array.from({ length: Math.max(2, Math.min(5, Math.round(width / IDEAL_COLUMN))) }, () => ({ height: 0, cards: [] as ReactNode[] }));
  const place = (card: ReactNode, height: number) => {
    const shortest = columns.reduce((a, b) => (b.height < a.height ? b : a));
    shortest.cards.push(card);
    shortest.height += height;
  };
  Children.toArray(lead).forEach((card) => place(card, LEAD));
  for (const a of items) place(<ArtCard key={a.id} art={a} showArtist={showArtist} priceOnImage={priceOnImage} />, tileRatio(a) + (priceOnImage ? 0 : CAPTION));
  return (
    <div ref={ref} className="flex items-start gap-3 min-[421px]:gap-5">
      {width > 0 &&
        columns.map((c, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-3.5 min-[421px]:gap-5">
            {c.cards}
          </div>
        ))}
    </div>
  );
}
