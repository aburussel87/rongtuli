'use client';
import Link from 'next/link';
import { LICENCE_LABEL } from '@/lib/format';
import type { ArtworkDetail } from '@/lib/types';

export function ArtworkSpecs({ art, returnDays }: { art: ArtworkDetail; returnDays: number | null | undefined }) {
  return (
    <dl className="mt-4 grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-2 border-y border-line py-4 text-sm">
      <dt className="text-muted">Medium</dt>
      <dd>{art.medium}</dd>
      {art.size && (
        <>
          <dt className="text-muted">Size</dt>
          <dd>{art.size}</dd>
        </>
      )}
      {art.year && (
        <>
          <dt className="text-muted">Year</dt>
          <dd>{art.year}</dd>
        </>
      )}
      <dt className="text-muted">Made</dt>
      <dd>{art.madeHow === 'BY_HAND' ? 'By hand · no AI' : art.aiGenerated ? 'Digitally · AI-generated' : 'Digitally, by the artist · no AI'}</dd>
      {art.shipsFrom && (
        <>
          <dt className="text-muted">Ships from</dt>
          <dd>
            {art.shipsFrom}
            {art.shippingDays && ` · ${art.shippingDays}`}
          </dd>
        </>
      )}
      <dt className="text-muted">Licence</dt>
      <dd>
        {LICENCE_LABEL[art.licence]}{' '}
        <Link href="/legal/licensing" className="link text-xs">
          What buyers get
        </Link>
      </dd>
      {returnDays && (
        <>
          <dt className="text-muted">Returns</dt>
          <dd>Change-of-mind returns within {returnDays} days</dd>
        </>
      )}
    </dl>
  );
}
