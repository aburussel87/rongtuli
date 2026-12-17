'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { fetchThread } from '@/lib/chat';
import { timeAgo } from '@/lib/format';
import { useSocket } from '@/lib/live';
import { seedPresence, useTyping } from '@/lib/presence';
import type { ThreadPerson } from '@/lib/types';
import { PresenceDot, PresenceText } from './presence';
import { Avatar, ErrorBox, Spinner } from './ui';

/** How often to repeat "still typing" while the person keeps typing. */
const TYPING_REPEAT_MS = 2_500;
/** Stop saying "typing" after this long without a keystroke. */
const TYPING_IDLE_MS = 4_000;

function TypingBubble({ people }: { people: ThreadPerson[] }) {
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

/**
 * A conversation: messages (oldest first) plus a composer. Live: new messages arrive via the
 * "messages" topic, plus typing indicators, read receipts ("Seen") and who's online.
 */
export function ThreadView({ id, height = 'min-h-40 max-h-[420px]', showHeader = true }: { id: string; height?: string; showHeader?: boolean }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const socket = useSocket();
  const [body, setBody] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const thread = useQuery({ queryKey: ['thread', id], queryFn: () => fetchThread(id) });

  // ── typing (outgoing) ──
  const typingSent = useRef(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTyping = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = null;
    if (typingSent.current) socket?.emit('typing', { conversationId: id, typing: false });
    typingSent.current = 0;
  }, [socket, id]);
  const noteTyping = (text: string) => {
    if (!socket) return;
    if (!text.trim()) return stopTyping();
    const now = Date.now();
    if (now - typingSent.current > TYPING_REPEAT_MS) {
      socket.emit('typing', { conversationId: id, typing: true });
      typingSent.current = now;
    }
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  };
  useEffect(() => stopTyping, [stopTyping]);

  const send = useMutation({
    mutationFn: () => post(`/conversations/${id}/messages`, { body }),
    onMutate: stopTyping,
    onSuccess: () => {
      setBody('');
      void qc.invalidateQueries({ queryKey: ['thread', id] });
      void qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  // ── typing (incoming) ──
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

  // Coming back to the tab marks the thread read (and sends "Seen").
  const { refetch } = thread;
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && void refetch();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refetch]);

  // ── read receipt: shown under my latest message ──
  const msgs = thread.data?.messages ?? [];
  const myLast = [...msgs].reverse().find((m) => !m.isSystem && m.sender?.id === me?.id);
  const lastOverall = [...msgs].reverse().find((m) => !m.isSystem);
  const seenBy = myLast
    ? others.filter((p) => p.lastReadAt && new Date(p.lastReadAt).getTime() >= new Date(myLast.createdAt).getTime())
    : [];
  const receipt = myLast && myLast.id === lastOverall?.id ? (seenBy.length ? (others.length > 1 ? `Seen by ${seenBy.map((p) => p.displayName.split(' ')[0]).join(', ')}` : 'Seen') : 'Sent') : null;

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
        <ul className="space-y-3">
          {msgs.map((m) => {
            if (m.isSystem) {
              return (
                <li key={m.id} className="text-center">
                  <span className="inline-block rounded-full bg-surface px-3 py-1 text-xs text-muted shadow-[var(--shadow-soft)]">{m.body}</span>
                </li>
              );
            }
            const mine = m.sender?.id === me?.id;
            return (
              <li key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <div className={`flex max-w-full items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
                  {!mine && m.sender && <Avatar name={m.sender.displayName} username={m.sender.username} url={m.sender.avatarUrl} size={28} />}
                  <div className={`max-w-[80%] min-w-0 rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-surface shadow-[var(--shadow-soft)]'}`}>
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <p className={`mt-0.5 text-[11px] ${mine ? 'text-white/70' : 'text-muted'}`}>{timeAgo(m.createdAt)}</p>
                  </div>
                </div>
                {m.id === myLast?.id && receipt && (
                  <span className={`mt-1 text-[11px] ${seenBy.length ? 'font-semibold text-primary' : 'text-muted'}`}>{receipt}</span>
                )}
              </li>
            );
          })}
          <TypingBubble people={typingPeople} />
        </ul>
        <div ref={bottom} />
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim()) send.mutate();
        }}
      >
        <textarea
          className="field min-h-11 min-w-0 flex-1 resize-none"
          rows={1}
          maxLength={2000}
          placeholder="Write a message…"
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            noteTyping(e.target.value);
          }}
          onBlur={stopTyping}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (body.trim()) send.mutate();
            }
          }}
          aria-label="Message"
        />
        <button className="btn btn-primary" disabled={send.isPending || !body.trim()}>
          Send
        </button>
      </form>
      <ErrorBox error={send.error} />
    </div>
  );
}

/** Small "who you're talking to" line with their online status. */
function ThreadHeader({ person }: { person: ThreadPerson }) {
  return (
    <div className="mb-2 flex min-w-0 items-center gap-2 text-sm">
      <span className="relative shrink-0">
        <Avatar name={person.displayName} username={person.username} url={person.avatarUrl} size={24} />
        <PresenceDot userId={person.id} size={9} />
      </span>
      <span className="truncate font-semibold">{person.displayName}</span>
      <PresenceText userId={person.id} />
    </div>
  );
}

