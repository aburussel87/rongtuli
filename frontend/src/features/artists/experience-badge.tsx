import Link from 'next/link';
import { Star } from '@/components/icons';
import { compact } from '@/lib/format';
import { count } from '@/lib/pricing';
import type { Experience } from '@/lib/types';

/** Experience from finished jobs and commissions. Nothing yet: nothing to show. */
export function ExperienceBadge({ of: { points, finished }, detailed = false }: { of: Experience; detailed?: boolean }) {
  if (!points && !finished) return null;
  if (!detailed)
    return (
      <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
        <Star size={13} className="text-primary" /> {compact(points)} experience · {finished} finished
      </span>
    );
  return (
    <Link href="/learn/jobs" title={`${count(finished, 'job or commission', 'jobs and commissions')} finished`} className="inline-flex items-center gap-1.5 hover:text-primary">
      <Star size={16} className="text-primary" />
      <b className="text-base text-ink">{compact(points)}</b> experience
    </Link>
  );
}
