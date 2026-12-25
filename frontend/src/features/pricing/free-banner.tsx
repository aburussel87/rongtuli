import { bdTime } from '@/lib/bd-time';
import type { Pricing } from '@/lib/pricing';

/** Says when everything is, or will be, free. Nothing when no free period is set or it is over. */
export function FreeBanner({ prices: { isFree, freeFrom, freeUntil } }: { prices: Pricing }) {
  if (!freeFrom || !freeUntil || (!isFree && Date.parse(freeFrom) < Date.now())) return null;
  return (
    <p className="mb-5 rounded-2xl bg-good-soft px-5 py-4 text-sm text-good">
      <b className="block text-base">{isFree ? 'Everything is free right now' : 'A free period is coming'}</b>
      From {bdTime(freeFrom)} to {bdTime(freeUntil)}, Bangladesh time.
    </p>
  );
}
