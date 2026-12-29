'use client';
import { useState } from 'react';
import { useSiteSettings } from '@/lib/site-settings';

/** Site-wide message set by admins in Settings. Dismissal lasts for this browser tab. */
export function Announcement() {
  const [hidden, setHidden] = useState(false);
  const text = useSiteSettings()?.announcement;
  if (!text || hidden) return null;
  return (
    <div className="flex items-center justify-center gap-3 bg-ink px-4 py-2 text-center text-sm text-white">
      <p className="min-w-0 break-words">{text}</p>
      <button className="shrink-0 text-white/70 hover:text-white" aria-label="Dismiss announcement" onClick={() => setHidden(true)}>
        ✕
      </button>
    </div>
  );
}
