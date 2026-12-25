import { bdTime } from '@/lib/bd-time';
import type { AdminPricing } from './types';

/** Whether the saved free period is running, coming or over. */
export function FreeStatus({ prices: { isFree, freeFrom, freeUntil } }: { prices: AdminPricing }) {
  const [tone, text] =
    !freeFrom || !freeUntil
      ? ['bg-surface-2 text-muted', 'Not set']
      : isFree
        ? ['bg-good-soft text-good', `Free now, until ${bdTime(freeUntil)}`]
        : Date.parse(freeFrom) > Date.now()
          ? ['bg-primary-soft text-primary', `Starts ${bdTime(freeFrom)}`]
          : ['bg-surface-2 text-muted', `Ended ${bdTime(freeUntil)}`];
  return <span className={`pill ${tone}`}>{text}</span>;
}
