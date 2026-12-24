'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { ErrorBox, Spinner } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { fetchThread } from '@/lib/chat';
import { seedPresence, useTyping } from '@/lib/presence';
import { MessageComposer } from './message-composer';
import { MessageList } from './message-list';
import { ThreadHeader } from './thread-header';
import { useMarkRead } from './use-mark-read';

/**
 * A conversation: messages (oldest first) plus a composer. Live: new messages arrive via the
 * socket ("message" events, no refetch), plus typing indicators, read receipts ("Seen") and who's online.
 */
export function ThreadView({ id, height = 'min-h-40 max-h-[420px]', showHeader = true }: { id: string; height?: string; showHeader?: boolean }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const bottom = useRef<HTMLDivElement>(null);
  const thread = useQuery({ queryKey: ['thread', id], queryFn: () => fetchThread(id) });

  const typingIds = useTyping(id);
  const others = (thread.data?.participants ?? []).filter((p) => p.id !== me?.id);
  const typingPeople = others.filter((p) => typingIds.includes(p.id));

  const count = thread.data?.messages.length ?? 0;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [count, typingPeople.length]);

  useEffect(() => {
    if (!thread.data) return;
    seedPresence(thread.data.participants);
    // Opening the thread marks it read on the server, so refresh the header badge.
    void qc.invalidateQueries({ queryKey: ['counts'] });
  }, [thread.data, qc]);

  const msgs = thread.data?.messages ?? [];
  useMarkRead(id, me?.id, msgs.at(-1)?.id);

  const header = showHeader && others.length === 1 && others[0];

  return (
    <div className="flex min-w-0 flex-col">
      {header && <ThreadHeader person={header} />}
      <div className={`${height} overflow-y-auto rounded-2xl bg-surface-2/70 p-3 sm:p-4`}>
        {thread.isLoading && (
          <div className="flex h-full items-center justify-center">
            <Spinner />
          </div>
        )}
        <ErrorBox error={thread.error} />
        {thread.data && msgs.length === 0 && !typingPeople.length && <p className="py-10 text-center text-sm text-muted">No messages yet. Say hello!</p>}
        <MessageList msgs={msgs} others={others} typingPeople={typingPeople} myId={me?.id} />
        <div ref={bottom} />
      </div>
      <MessageComposer id={id} />
    </div>
  );
}
