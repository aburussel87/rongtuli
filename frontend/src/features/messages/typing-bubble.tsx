'use client';
import { Avatar } from '@/components/ui';
import type { ThreadPerson } from '@/lib/types';

export function TypingBubble({ people }: { people: ThreadPerson[] }) {
  if (!people.length) return null;
  const names = people.map((p) => p.displayName.split(' ')[0]);
  const text = names.length === 1 ? `${names[0]} is typing` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are typing`;
  return (
    <li className="flex items-end gap-2" aria-live="polite">
      <Avatar name={people[0].displayName} username={people[0].username} url={people[0].avatarUrl} size={28} />
      <div className="rounded-2xl rounded-bl-md bg-surface px-3.5 py-2.5 shadow-[var(--shadow-soft)]">
        <span className="sr-only">{text}</span>
        <span className="flex gap-1" aria-hidden>
          {[0, 150, 300].map((d) => (
            <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />
          ))}
        </span>
      </div>
    </li>
  );
}
