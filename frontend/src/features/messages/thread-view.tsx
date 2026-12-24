'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ErrorBox, Loader } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { fetchThread } from '@/lib/chat';
import { seedPresence, useTyping } from '@/lib/presence';
import type { Message } from '@/lib/types';
import { DeleteMessage } from './delete-message';
import { MessageComposer } from './message-composer';
import { MessageList } from './message-list';
import type { MessageActions } from './message-bubble';
import { ThreadHeader } from './thread-header';
import { useMarkRead } from './use-mark-read';
import { useOlderMessages } from './use-older-messages';
import { useReact } from './use-react';

/**
 * A conversation: messages (oldest first) plus a composer. Live: new messages arrive via the
 * socket ("message" events, no refetch), plus typing indicators, read receipts ("Seen") and who's online.
 */
export function ThreadView({ id, height = 'min-h-40 max-h-[420px]', showHeader = true }: { id: string; height?: string; showHeader?: boolean }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const bottom = useRef<HTMLDivElement>(null);
  const thread = useQuery({ queryKey: ['thread', id], queryFn: () => fetchThread(qc, id) });
  const older = useOlderMessages(id, thread.data);

  const react = useReact(id);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState<Message | null>(null);
  useEffect(() => setReplyTo(null), [id]);
  const actions: MessageActions = {
    onReply: setReplyTo,
    onReact: (m, emoji) => react.mutate({ messageId: m.id, emoji }),
    onDelete: setDeleting,
    onShow: showMessage,
  };

  const typingIds = useTyping(id);
  const others = (thread.data?.participants ?? []).filter((p) => p.id !== me?.id);
  const typingPeople = others.filter((p) => typingIds.includes(p.id));

  const lastId = thread.data?.messages.at(-1)?.id;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [lastId, typingPeople.length]);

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
      <div ref={older.box} className={`${height} overflow-y-auto rounded-2xl bg-surface-2/70 p-3 sm:p-4`}>
        {thread.isLoading && (
          <div className="flex h-full items-center justify-center">
            <Loader />
          </div>
        )}
        <ErrorBox error={thread.error} />
        {thread.data && msgs.length === 0 && !typingPeople.length && <p className="py-10 text-center text-sm text-muted">No messages yet. Say hello!</p>}
        <div ref={older.top} className="flex justify-center">
          {older.loading && <Loader size="sm" label="Loading older messages" />}
          {older.failed && (
            <button type="button" className="btn btn-soft btn-sm" onClick={older.retry}>
              Couldn&apos;t load older messages. Try again
            </button>
          )}
        </div>
        <MessageList conversationId={id} msgs={msgs} others={others} typingPeople={typingPeople} myId={me?.id} actions={actions} />
        <div ref={bottom} />
      </div>
      <MessageComposer key={id} id={id} replyTo={replyTo} onReplyDone={() => setReplyTo(null)} />
      <DeleteMessage conversationId={id} message={deleting} onClose={() => setDeleting(null)} onDeleted={(m) => replyTo?.id === m.id && setReplyTo(null)} />
    </div>
  );
}

/** Scrolls to a message and marks it for a moment. Older ones that aren't loaded stay where they are. */
function showMessage(messageId: string) {
  const el = document.getElementById(`message-${messageId}`);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.add('bg-primary-soft');
  setTimeout(() => el.classList.remove('bg-primary-soft'), 1500);
}
