'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { get, post, qs } from '@/lib/api';
import { seedPresence } from '@/lib/presence';
import { PresenceDot } from './presence';
import { Avatar } from './ui';

interface Person {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reason: 'chatted' | 'mutual' | 'following' | 'follows_you' | null;
  online: boolean;
  lastSeenAt: string | null;
}

const REASON: Record<NonNullable<Person['reason']>, string> = {
  chatted: 'You’ve messaged',
  mutual: 'You follow each other',
  following: 'You follow',
  follows_you: 'Follows you',
};

/** Waits for typing to pause before searching, so each keystroke isn't a request. */
function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * "New message" search at the top of the inbox. Focus shows suggestions (recent chats, people you
 * follow); typing ranks everyone by name match and how close they are to you. Arrow keys + Enter work.
 */
export function PeopleSearch() {
  const router = useRouter();
  const qc = useQueryClient();
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = useDebounced(text.trim(), 200);
  const typing = text.trim() !== q;

  const people = useQuery({
    queryKey: ['people', q],
    queryFn: () => get<Person[]>(`/conversations/people${qs({ q })}`),
    enabled: open && (q.length === 0 || q.replace(/^@/, '').length >= 2),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
  const results = people.data ?? [];
  useEffect(() => {
    if (people.data) seedPresence(people.data);
  }, [people.data]);
  useEffect(() => setActive(0), [q]);

  // Close when clicking anywhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const start = useMutation({
    mutationFn: (username: string) => post<{ id: string }>(`/conversations/with/${encodeURIComponent(username)}`),
    onSuccess: ({ id }) => {
      setOpen(false);
      setText('');
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      router.push(`/messages/${id}`);
    },
  });

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') return setOpen(false);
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
    <div ref={box} className="relative mb-3">
      <label className="relative block">
        <span className="sr-only">Search people to message</span>
        <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth={2}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder="Search people"
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && results[active] ? `${listId}-${results[active].id}` : undefined}
          className="field w-full !rounded-full !pl-10"
        />
      </label>

      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
          <p className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">{q ? 'People' : 'Suggested'}</p>
          {tooShort ? (
            <p className="px-4 pb-4 pt-1 text-sm text-muted">Keep typing…</p>
          ) : people.isError ? (
            <p className="px-4 pb-4 pt-1 text-sm text-bad">{(people.error as Error).message}</p>
          ) : !results.length ? (
            <p className="px-4 pb-4 pt-1 text-sm text-muted">
              {people.isFetching || typing ? 'Searching…' : q ? `No one found for “${q}”.` : 'Search by name or @username.'}
            </p>
          ) : (
            <ul id={listId} role="listbox" className={`max-h-80 overflow-y-auto pb-2 transition-opacity ${typing || people.isFetching ? 'opacity-70' : ''}`}>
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
                  {start.isPending && start.variables === p.username && <span className="text-xs text-muted">Opening…</span>}
                </li>
              ))}
            </ul>
          )}
          {start.isError && <p className="px-4 pb-3 text-sm text-bad">{(start.error as Error).message}</p>}
        </div>
      )}
    </div>
  );
}
