'use client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { get } from '@/lib/api';

/** Site-wide message set by admins in Settings. Dismissal lasts for this browser tab. */
export function Announcement() {
  const [hidden, setHidden] = useState(false);
  const text = useQuery({
    queryKey: ['site-settings'],
    queryFn: () => get<{ announcement: string | null }>('/settings'),
    staleTime: 5 * 60_000,
  }).data?.announcement;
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
