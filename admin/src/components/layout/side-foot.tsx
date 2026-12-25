'use client';
import { SITE_URL } from '@/lib/format';
import { useLive } from '@/lib/live';

/** Under the links: whether live updates are coming in, and the way to the public site. */
export function SideFoot() {
  const live = useLive();
  return (
    <div className="mt-auto flex items-center justify-between gap-2 px-2 pb-1.5 text-xs text-muted">
      <span className="flex items-center gap-1.5">
        <span className={`size-2 rounded-full ${live ? 'bg-[#22a861]' : 'bg-line'}`} />
        {live ? 'Live' : 'Offline'}
      </span>
      <a href={SITE_URL} target="_blank" rel="noreferrer" className="font-medium hover:text-ink">
        Open Tulio ↗
      </a>
    </div>
  );
}
