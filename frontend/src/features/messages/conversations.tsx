'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect } from 'react';
import { Avatar, Empty, ErrorBox, PageLoader } from '@/components/ui';
import { PushPrompt } from '@/features/push/push-prompt';
import { get } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { fetchThread } from '@/lib/chat';
import { timeAgo } from '@/lib/format';
import { seedPresence } from '@/lib/presence';
import type { ConversationSummary } from '@/lib/types';
import { PeopleSearch } from './people-search';
import { PresenceDot, PresenceText } from './presence';
import { ThreadView } from './thread-view';

/** Inbox: list on the left, open conversation on the right. Phones show one at a time. */
export function Conversations({ activeId }: { activeId?: string }) {
  const { me } = useMe();
  const list = useQuery({ queryKey: ['conversations'], queryFn: () => get<ConversationSummary[]>('/conversations') });
  const qc = useQueryClient();
  const thread = useQuery({ queryKey: ['thread', activeId], queryFn: () => fetchThread(qc, activeId!), enabled: !!activeId });
  const other = thread.data?.participants.find((p) => p.id !== me?.id);
  useEffect(() => {
    if (list.data) seedPresence(list.data.flatMap((c) => c.with));
  }, [list.data]);

  return (
    <div>
      <h1 className={`h1 mb-5 ${activeId ? 'hidden lg:block' : ''}`}>Messages</h1>
      <div className={activeId ? 'hidden lg:block' : ''}>
        <PushPrompt />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className={`min-w-0 ${activeId ? 'hidden lg:block' : ''}`}>
          <PeopleSearch />
          <ErrorBox error={list.error} />
          {list.isLoading && <PageLoader />}
          {list.data?.length === 0 && <Empty title="No messages yet" body="Search for someone above, message an artist from their profile, or start a commission." />}
          <ul className="space-y-1.5">
            {list.data?.map((c) => {
              const who = c.with[0];
              return (
                <li key={c.id}>
                  <Link
                    href={`/messages/${c.id}`}
                    className={`flex min-w-0 items-center gap-3 rounded-2xl p-3 transition ${c.id === activeId ? 'bg-surface shadow-[var(--shadow-soft)]' : 'hover:bg-surface/70'}`}
                  >
                    <span className="relative shrink-0">
                      {who ? <Avatar name={who.displayName} username={who.username} url={who.avatarUrl} size={44} /> : <Avatar name="?" size={44} />}
                      {who && <PresenceDot userId={who.id} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className={`truncate ${c.unread ? 'font-extrabold' : 'font-semibold'}`}>{who?.displayName ?? 'Deleted account'}</p>
                        <span className="shrink-0 text-xs text-muted">{timeAgo(c.lastMessageAt)}</span>
                      </div>
                      {c.commission && <p className="truncate text-xs font-semibold text-primary">#{c.commission.number} {c.commission.title}</p>}
                      <p className={`truncate text-sm ${c.unread ? 'text-ink' : 'text-muted'}`}>
                        {c.lastMessage ? `${c.lastMessage.senderId === me?.id ? 'You: ' : ''}${c.lastMessage.body}` : 'No messages yet'}
                      </p>
                    </div>
                    {c.unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className={`card min-w-0 p-4 sm:p-5 ${activeId ? '' : 'hidden lg:block'}`}>
          {!activeId ? (
            <p className="py-24 text-center text-sm text-muted">Choose a conversation.</p>
          ) : (
            <>
              <div className="mb-3 flex items-center gap-3">
                <Link href="/messages" className="btn btn-ghost btn-sm -ml-2 lg:hidden" aria-label="Back to messages">
                  ←
                </Link>
                {other && (
                  <Link href={`/@${other.username}`} className="flex min-w-0 items-center gap-3">
                    <span className="relative shrink-0">
                      <Avatar name={other.displayName} username={other.username} url={other.avatarUrl} size={36} />
                      <PresenceDot userId={other.id} size={11} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{other.displayName}</span>
                      <PresenceText userId={other.id} className="block" />
                    </span>
                  </Link>
                )}
                {thread.data?.commission && (
                  <Link href={`/commissions/${thread.data.commission.id}`} className="btn btn-soft btn-sm ml-auto shrink-0">
                    View commission
                  </Link>
                )}
              </div>
              <ErrorBox error={thread.error} />
              <ThreadView id={activeId} showHeader={false} height="h-[calc(100dvh-330px)] min-h-[320px] lg:h-[calc(100dvh-280px)]" />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
