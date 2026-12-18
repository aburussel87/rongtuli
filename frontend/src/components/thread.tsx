'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { fetchThread } from '@/lib/chat';
import { useSocket } from '@/lib/live';
import { seedPresence, useTyping } from '@/lib/presence';
import { addMessageToCache } from '@/lib/chat-cache';
import type { Message, Thread, ThreadPerson } from '@/lib/types';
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
 * socket ("message" events, no refetch), plus typing indicators, read receipts ("Seen") and who's online.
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
    mutationFn: () => post<Message>(`/conversations/${id}/messages`, { body }),
    onMutate: stopTyping,
    onSuccess: (message) => {
      setBody('');
      // Shown at once; the socket echo of the same message is ignored (same ID).
      addMessageToCache(qc, id, message, me?.id);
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

  // ── marking read ──
  // Opening the thread marks it read (the GET does it). After that, messages pushed into the open
  // thread are marked read with a small POST, only while the tab is on screen, so the sender's
  // "Seen" is honest. `undefined`: not loaded yet; `null`: loaded while hidden, nothing marked.
  const readUpTo = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    readUpTo.current = undefined;
  }, [id]);
  const markReadIfNeeded = useCallback(() => {
    const last = qc.getQueryData<Thread>(['thread', id])?.messages.at(-1);
    if (!last || last.id === readUpTo.current || document.visibilityState !== 'visible') return;
    readUpTo.current = last.id;
    if (last.sender?.id === me?.id) return; // Sending already counts as reading.
    post(`/conversations/${id}/read`).catch(() => {
      readUpTo.current = null; // Try again next time.
    });
  }, [qc, id, me?.id]);
  const lastId = thread.data?.messages.at(-1)?.id;
  useEffect(() => {
    if (!lastId) return;
    if (readUpTo.current === undefined) {
      readUpTo.current = document.visibilityState === 'visible' ? lastId : null;
      return;
    }
    markReadIfNeeded();
  }, [lastId, markReadIfNeeded]);
  useEffect(() => {
    document.addEventListener('visibilitychange', markReadIfNeeded);
    return () => document.removeEventListener('visibilitychange', markReadIfNeeded);
  }, [markReadIfNeeded]);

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
        <ul>
          {msgs.map((m, i) => {
            const prev = msgs[i - 1];
            const next = msgs[i + 1];
            // Like Messenger: a time line when the chat picks up after a pause, and messages from the
            // same person in a row grouped into one block (tight spacing, one avatar, joined corners).
            const showTime = !prev || gapAfter(prev, m);
            const sameAsPrev = !!prev && !showTime && sameSender(prev, m);
            const sameAsNext = !!next && !gapAfter(m, next) && sameSender(m, next);
            if (m.isSystem) {
              return (
                <li key={m.id} className="mt-3 text-center first:mt-0">
                  {showTime && <TimeLine at={m.createdAt} />}
                  <span className="inline-block rounded-full bg-surface px-3 py-1 text-xs text-muted shadow-[var(--shadow-soft)]">{m.body}</span>
                </li>
              );
            }
            const mine = m.sender?.id === me?.id;
            const corners = mine
              ? `${sameAsPrev ? 'rounded-tr-md' : ''} ${sameAsNext ? 'rounded-br-md' : ''}`
              : `${sameAsPrev ? 'rounded-tl-md' : ''} ${sameAsNext ? 'rounded-bl-md' : ''}`;
            return (
              <li key={m.id} className={sameAsPrev ? 'mt-0.5' : 'mt-3 first:mt-0'}>
                {showTime && <TimeLine at={m.createdAt} />}
                <div className={`flex w-full items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                  {!mine &&
                    (sameAsNext || !m.sender ? (
                      <span className="w-7 shrink-0" aria-hidden />
                    ) : (
                      <span className="shrink-0">
                        <Avatar name={m.sender.displayName} username={m.sender.username} url={m.sender.avatarUrl} size={28} />
                      </span>
                    ))}
                  <div
                    title={fullTime(m.createdAt)}
                    className={`w-fit max-w-[78%] whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-[15px] leading-snug sm:max-w-[65%] ${corners} ${
                      mine ? 'bg-primary text-white' : 'bg-surface text-ink shadow-[var(--shadow-soft)]'
                    }`}
                  >
                    {m.body}
                  </div>
                </div>
                {m.id === myLast?.id && receipt && (
                  <p className={`mt-1 text-right text-[11px] ${seenBy.length ? 'font-semibold text-primary' : 'text-muted'}`}>{receipt}</p>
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

/** A pause longer than this starts a new group with a time line above it. */
const GROUP_GAP_MS = 10 * 60_000;
const gapAfter = (a: Message, b: Message) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() > GROUP_GAP_MS;
const sameSender = (a: Message, b: Message) => !a.isSystem && !b.isSystem && a.sender?.id === b.sender?.id;

/** "3:45 PM" today, "Mon 3:45 PM" this week, "Dec 3, 3:45 PM" this year, else with the year. */
function chatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return time;
  if (now.getTime() - d.getTime() < 6 * 86_400_000) return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${time}`;
  const sameYear = d.getFullYear() === now.getFullYear();
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })}, ${time}`;
}

const fullTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function TimeLine({ at }: { at: string }) {
  return <p className="mb-2 mt-4 text-center text-[11px] font-semibold text-muted first:mt-0">{chatTime(at)}</p>;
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

