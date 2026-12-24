'use client';
import { Avatar, TypingDots } from '@/components/ui';
import type { ThreadPerson } from '@/lib/types';

export function TypingBubble({ people }: { people: ThreadPerson[] }) {
  if (!people.length) return null;
  return (
    <li className="flex items-end gap-2" aria-live="polite">
      <Avatar name={people[0].displayName} username={people[0].username} url={people[0].avatarUrl} size={28} />
      <div className="rounded-2xl rounded-bl-md bg-surface px-3.5 py-2.5 shadow-[var(--shadow-soft)]">
        <TypingDots names={people.map((p) => p.displayName)} />
      </div>
    </li>
  );
}
