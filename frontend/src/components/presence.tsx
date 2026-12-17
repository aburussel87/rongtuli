'use client';
import { presenceLabel, usePresence } from '@/lib/presence';

/** Green dot on an avatar while the person is online. Wrap the avatar in a `relative` element. */
export function PresenceDot({ userId, size = 12 }: { userId: string; size?: number }) {
  const p = usePresence(userId);
  if (!p?.online) return null;
  return (
    <span
      className="absolute bottom-0 right-0 rounded-full bg-good ring-2 ring-surface"
      style={{ width: size, height: size }}
      aria-label="Online"
      role="img"
    />
  );
}

/** "Online" / "Active 5m ago" under a name, or nothing when unknown. */
export function PresenceText({ userId, className = '' }: { userId: string; className?: string }) {
  const label = presenceLabel(usePresence(userId));
  if (!label) return null;
  return <span className={`text-xs ${label === 'Online' ? 'font-semibold text-good' : 'text-muted'} ${className}`}>{label}</span>;
}
