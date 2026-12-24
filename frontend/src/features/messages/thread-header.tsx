'use client';
import { Avatar } from '@/components/ui';
import type { ThreadPerson } from '@/lib/types';
import { PresenceDot, PresenceText } from './presence';

/** Small "who you're talking to" line with their online status. */
export function ThreadHeader({ person }: { person: ThreadPerson }) {
  return (
    <div className="mb-2 flex min-w-0 items-center gap-2 text-sm">
      <span className="relative shrink-0">
        <Avatar name={person.displayName} username={person.username} url={person.avatarUrl} size={24} />
        <PresenceDot userId={person.id} size={9} />
      </span>
      <span className="truncate font-semibold">{person.displayName}</span>
      <PresenceText userId={person.id} />
    </div>
  );
}
