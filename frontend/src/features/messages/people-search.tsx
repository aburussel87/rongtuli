'use client';
import { useEffect, useId, useState } from 'react';
import { Spinner } from '@/components/ui';
import { useDebounced } from '@/lib/use-debounced';
import { FoundPersonRow, isLongEnough, usePeople, useStartChat } from './found-people';

/**
 * Finds someone to message, in the "New chat" dialog. Starts with suggestions (recent chats, people
 * you follow); typing ranks everyone by name match and how close they are to you. Arrow keys + Enter work.
 */
export function PeopleSearch({ onDone }: { onDone: () => void }) {
  const listId = useId();
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const q = useDebounced(text.trim(), 200);
  const typing = text.trim() !== q;

  const people = usePeople(q);
  const results = people.data ?? [];
  useEffect(() => setActive(0), [q]);

  const start = useStartChat(onDone);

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

  const tooShort = q.length > 0 && !isLongEnough(q);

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
                <FoundPersonRow p={p} opening={start.isPending && start.variables === p.username} />
              </li>
            ))}
          </ul>
        )}
        {start.isError && <p className="px-4 pb-3 text-sm text-bad">{(start.error as Error).message}</p>}
      </div>
    </div>
  );
}
