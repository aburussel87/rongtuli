'use client';
import Link from 'next/link';
import { money } from '@/lib/format';
import type { ArtworkDetail } from '@/lib/types';

export function CommissionCallout({ artist }: { artist: ArtworkDetail['artist'] }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-good-soft p-4">
      <div className="min-w-0 flex-1">
        <p className="font-bold text-good">Want something made just for you?</p>
        <p className="text-xs text-good/90">
          {artist.displayName.split(' ')[0]}'s commissions are open
          {artist.commissionFromCents !== null && ` · from ${money(artist.commissionFromCents)}`}
        </p>
      </div>
      <Link href={`/commission/${artist.username}`} className="btn btn-good btn-sm">
        Commission {artist.displayName.split(' ')[0]}
      </Link>
    </div>
  );
}
