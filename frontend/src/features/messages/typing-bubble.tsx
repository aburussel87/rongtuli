'use client';
import { Avatar, typingText } from '@/components/ui';
import type { ThreadPerson } from '@/lib/types';

/** Like Messenger: whoever is typing gets their photo and a bubble of dots. */
export function TypingBubble({ people }: { people: ThreadPerson[] }) {
  if (!people.length) return null;
  return (
    <div className="mt-2 flex animate-pop items-end gap-2" aria-live="polite">
      <Avatar name={people[0].displayName} username={people[0].username} url={people[0].avatarUrl} size={28} />
      <span className="inline-flex h-9 items-center gap-1 rounded-2xl rounded-bl-md bg-surface px-3.5 shadow-sm">
        <span className="sr-only">{typingText(people.map((p) => p.displayName))}</span>
        {[0, 150, 300].map((d) => (
          <span key={d} aria-hidden className="size-2 animate-typing-dot rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />
        ))}
      </span>
    </div>
  );
}
