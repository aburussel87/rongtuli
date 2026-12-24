'use client';
import { useEffect, useState } from 'react';
import { ACTIVE_NOW, presenceLabel, usePresence } from '@/lib/presence';

/**
 * Status dot on an avatar: green while active, grey when inactive. Everyone's status is always
 * shown; there is no setting to hide it. Wrap the avatar in a `relative` element.
 */
export function PresenceDot({ userId, size = 12 }: { userId: string; size?: number }) {
  const p = usePresence(userId);
  if (!p) return null; // Not loaded yet.
  return (
    <span
      className={`absolute bottom-0 right-0 rounded-full ring-2 ring-surface ${p.online ? 'bg-good' : 'bg-[#b5b3c7]'}`}
      style={{ width: size, height: size }}
      aria-label={p.online ? 'Active now' : 'Inactive'}
      title={presenceLabel(p) ?? undefined}
      role="img"
    />
  );
}

/** "Active now" / "Active 5m ago" / "Inactive" under a name. */
export function PresenceText({ userId, className = '' }: { userId: string; className?: string }) {
  const label = presenceLabel(usePresence(userId));
  // Counts the minutes up while the chat stays open.
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!label) return null;
  return <span className={`truncate text-xs ${label === ACTIVE_NOW ? 'text-good' : 'text-muted'} ${className}`}>{label}</span>;
}
