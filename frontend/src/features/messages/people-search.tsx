'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { Avatar, Spinner } from '@/components/ui';
import { get, post, qs } from '@/lib/api';
import { seedPresence } from '@/lib/presence';
import { useDebounced } from '@/lib/use-debounced';
import { PresenceDot } from './presence';

interface FoundPerson {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reason: 'chatted' | 'mutual' | 'following' | 'follows_you' | null;
  online: boolean;
  lastSeenAt: string | null;
}

const REASON: Record<NonNullable<FoundPerson['reason']>, string> = {
  chatted: 'You’ve messaged',
  mutual: 'You follow each other',
  following: 'You follow',
  follows_you: 'Follows you',
};

/**
 * Finds someone to message, in the "New chat" dialog. Starts with suggestions (recent chats, people
 * you follow); typing ranks everyone by name match and how close they are to you. Arrow keys + Enter work.
 */
export function PeopleSearch({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const listId = useId();
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const q = useDebounced(text.trim(), 200);
  const typing = text.trim() !== q;

  const people = useQuery({
    queryKey: ['people', q],
    queryFn: () => get<FoundPerson[]>(`/conversations/people${qs({ q })}`),
    enabled: q.length === 0 || q.replace(/^@/, '').length >= 2,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
  const results = people.data ?? [];
  useEffect(() => {
    if (people.data) seedPresence(people.data);
  }, [people.data]);
  useEffect(() => setActive(0), [q]);

  const start = useMutation({
    mutationFn: (username: string) => post<{ id: string }>(`/conversations/with/${encodeURIComponent(username)}`),
    onSuccess: ({ id }) => {
      onDone();
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      router.push(`/messages/${id}`);
    },
  });

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!results.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const p = results[active];
      if (p) start.mutate(p.username);
    }
  }

  const tooShort = q.length > 0 && q.replace(/^@/, '').length < 2;

  return (
    <div className="font-chat">
      <label className="relative block">
        <span className="sr-only">Search people to message</span>
        <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth={2}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder="Search people"
          autoComplete="off"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
          className="field w-full !rounded-full !pl-10 pointer-coarse:!text-base"
        />
      </label>

      <div className="-mx-2 mt-2 min-h-60">
        <p className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">{q ? 'People' : 'Suggested'}</p>
        {tooShort ? (
          <p className="px-4 pb-4 pt-1 text-sm text-muted">Keep typing…</p>
        ) : people.isError ? (
          <p className="px-4 pb-4 pt-1 text-sm text-bad">{(people.error as Error).message}</p>
        ) : !results.length ? (
          <p className="px-4 pb-4 pt-1 text-sm text-muted">
            {people.isFetching || typing ? (
              <>
                <Spinner /> Searching…
              </>
            ) : q ? `No one found for “${q}”.` : 'Search by name or @username.'}
          </p>
        ) : (
          <ul id={listId} role="listbox" className={`max-h-[50vh] overflow-y-auto pb-2 transition-opacity ${typing || people.isFetching ? 'opacity-70' : ''}`}>
            {results.map((p, i) => (
              <li
                key={p.id}
                id={`${listId}-${p.id}`}
                role="option"
                aria-selected={i === active}
                onPointerEnter={() => setActive(i)}
                onClick={() => start.mutate(p.username)}
                className={`mx-2 flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 ${i === active ? 'bg-primary/10' : ''}`}
              >
                <span className="relative shrink-0">
                  <Avatar name={p.displayName} username={p.username} url={p.avatarUrl} size={40} />
                  <PresenceDot userId={p.id} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.displayName}</span>
                  <span className="block truncate text-xs text-muted">
                    @{p.username}
                    {p.reason && ` · ${REASON[p.reason]}`}
                  </span>
                </span>
                {start.isPending && start.variables === p.username && <Spinner className="text-primary" />}
              </li>
            ))}
          </ul>
        )}
        {start.isError && <p className="px-4 pb-3 text-sm text-bad">{(start.error as Error).message}</p>}
      </div>
    </div>
  );
}
