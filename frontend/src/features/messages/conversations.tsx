'use client';
import { Skeleton } from '@/components/skeleton';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type CSSProperties } from 'react';
import { Bubble, Search, SquarePen } from '@/components/icons';
import { ErrorBox, Modal } from '@/components/ui';
import { PushPrompt } from '@/features/push/push-prompt';
import { useMe } from '@/lib/auth';
import { fetchConversations } from '@/lib/chat';
import { useDebounced } from '@/lib/use-debounced';
import { ConversationRow } from './conversation-row';
import { MorePeople, isLongEnough, usePeople } from './found-people';
import { PeopleSearch } from './people-search';
import { ThreadView } from './thread-view';
import { useVisibleArea } from './use-visible-area';

/**
 * Messages, like Messenger. Laptops: the chats on the left and the open one on the right, filling
 * the screen under the header. Phones: the list, and an open chat over the whole screen.
 */
export function Conversations({ activeId }: { activeId?: string }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['conversations'], queryFn: () => fetchConversations(qc) });
  const [q, setQ] = useState('');
  const [newChat, setNewChat] = useState(false);
  const area = useVisibleArea();
  const search = useDebounced(q.trim(), 200);
  const people = usePeople(search, false);
  const words = q.trim().toLowerCase();
  const shown = list.data?.filter((c) => !words || [c.with[0]?.displayName, c.with[0]?.username, c.commission?.title].some((t) => t?.toLowerCase().includes(words)));
  // Someone whose chat is already listed isn't repeated; a commission's chat is another one.
  const listed = new Set(shown?.filter((c) => !c.commission).map((c) => c.with[0]?.username));
  const searching = isLongEnough(words) && (q.trim() !== search || people.isFetching);
  const more = isLongEnough(words) ? (people.data ?? []).filter((p) => !listed.has(p.username)) : [];

  return (
    <div className="-mx-4 -mt-6 flex h-[calc(100dvh-8.25rem-env(safe-area-inset-bottom))] overflow-hidden bg-surface font-chat sm:mx-0 sm:mt-0 sm:h-[calc(100dvh-10.5rem)] sm:rounded-[var(--radius-card)] sm:border sm:border-line lg:h-(--panel-h)">
      <aside className={`w-full min-w-0 flex-col border-line md:w-80 md:shrink-0 md:border-r lg:w-72 xl:w-80 2xl:w-96 ${activeId ? 'hidden md:flex' : 'flex'}`}>
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
          <h1 className="font-display text-2xl font-bold tracking-tight">Chats</h1>
          <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-surface-2" onClick={() => setNewChat(true)} aria-label="New chat" title="New chat">
            <SquarePen />
          </button>
        </div>
        <label className="relative mx-4 mb-3 block">
          <span className="sr-only">Search chats</span>
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search chats…"
            className="h-10 w-full rounded-xl border border-line bg-page pl-10 pr-3 text-sm outline-none focus:border-primary focus:bg-surface pointer-coarse:text-base"
          />
        </label>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          <div className="px-2">
            <PushPrompt />
            <ErrorBox error={list.error} />
          </div>
          {list.isLoading && <Skeleton of="chats" />}
          {list.data?.length === 0 && !words && (
            <div className="px-4 py-10 text-center">
              <Bubble size={40} className="mx-auto text-primary/50" />
              <p className="mt-3 font-semibold">No chats yet</p>
              <p className="mt-1 text-sm text-muted">Message an artist, or anyone else on Tulio.</p>
              <button type="button" className="btn btn-primary mt-4" onClick={() => setNewChat(true)}>
                Start a chat
              </button>
            </div>
          )}
          {!!words && !!list.data && !shown?.length && !more.length && <p className="px-4 py-8 text-center text-sm text-muted">{searching ? 'Searching…' : 'No chats or people match.'}</p>}
          <ul>
            {shown?.map((c) => (
              <li key={c.id}>
                <ConversationRow c={c} myId={me?.id} active={c.id === activeId} />
              </li>
            ))}
          </ul>
          <MorePeople people={more} />
        </div>
      </aside>

      {activeId ? (
        // Phones: over the site's header and bottom bar, and above the keyboard.
        <section
          className="flex min-w-0 flex-1 flex-col bg-surface pb-[env(safe-area-inset-bottom)] max-md:fixed max-md:inset-x-0 max-md:top-(--top,0px) max-md:z-45 max-md:h-(--height,100dvh) md:pb-0"
          style={area && ({ '--top': `${area.top}px`, '--height': `${area.height}px` } as CSSProperties)}
        >
          <ThreadView key={activeId} id={activeId} backHref="/messages" showCommission />
        </section>
      ) : (
        <section className="hidden min-w-0 flex-1 place-items-center bg-page p-6 text-center md:grid">
          <div>
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary-soft text-primary">
              <Bubble size={32} />
            </span>
            <p className="mt-4 font-semibold">Pick a chat</p>
            <p className="mt-1 text-sm text-muted">Or start a new one with someone on Tulio.</p>
          </div>
        </section>
      )}

      <Modal open={newChat} onClose={() => setNewChat(false)} title="New chat">
        <PeopleSearch onDone={() => setNewChat(false)} />
      </Modal>
    </div>
  );
}
