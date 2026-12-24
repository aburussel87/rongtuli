import type { QueryClient } from '@tanstack/react-query';
import { get, qs } from './api';
import { markReadInCache } from './chat-cache';
import { seedPresence } from './presence';
import type { ConversationSummary, LibraryItem, LibraryKind, Message, Thread, ThreadPerson } from './types';

const later = (a?: string | null, b?: string | null) => ((a ?? '') > (b ?? '') ? a : b);
/** Ticks only move forward: one that came over the socket while this was loading isn't undone. */
const keepReceipts = (fetched: ThreadPerson[], shown: ThreadPerson[] | undefined) =>
  fetched.map((p) => {
    const s = shown?.find((x) => x.id === p.id);
    return s ? { ...p, lastReadAt: later(s.lastReadAt, p.lastReadAt), lastDeliveredAt: later(s.lastDeliveredAt, p.lastDeliveredAt) } : p;
  });

export async function fetchConversations(qc: QueryClient): Promise<ConversationSummary[]> {
  const list = await get<ConversationSummary[]>('/conversations');
  seedPresence(list.flatMap((c) => c.with));
  const shown = qc.getQueryData<ConversationSummary[]>(['conversations']);
  return list.map((c) => ({ ...c, with: keepReceipts(c.with, shown?.find((s) => s.id === c.id)?.with) }));
}

/**
 * Loads a conversation's latest messages. While the tab is hidden it asks the API not to mark it
 * read, so the other person only sees "Seen" once it's actually on screen. What the chat already
 * shows is kept: older messages that were scrolled to, and mine that are still being sent.
 */
export async function fetchThread(qc: QueryClient, id: string): Promise<Thread> {
  const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  const latest = await get<Thread>(`/conversations/${id}${hidden ? '?markRead=false' : ''}`);
  seedPresence(latest.participants);
  if (!hidden) markReadInCache(qc, id);
  const shown = qc.getQueryData<Thread>(['thread', id]);
  if (!shown) return latest;
  const newest = latest.messages.at(-1)?.createdAt ?? '';
  const have = new Set(latest.messages.flatMap((m) => (m.clientId ? [m.id, m.clientId] : [m.id])));
  const missing = (m: Message) => !have.has(m.id) && !(m.clientId && have.has(m.clientId));
  // Arrived over the socket while this was loading, or mine and not stored yet.
  const extra = shown.messages.filter((m) => missing(m) && (m.pending || m.failed || m.createdAt > newest));
  const joins = shown.messages.findIndex((m) => m.id === latest.messages[0]?.id);
  // Not joined up: so much arrived meanwhile that there would be a gap. Then start from the latest again.
  const older = joins > 0 ? shown.messages.slice(0, joins) : [];
  return { ...latest, participants: keepReceipts(latest.participants, shown.participants), messages: [...older, ...latest.messages, ...extra], hasMore: older.length ? shown.hasMore : latest.hasMore };
}

/** The 50 messages before `before` (a message's time). */
export const fetchOlder = (id: string, before: string) => get<Thread>(`/conversations/${id}${qs({ before })}`);

export const fetchLibrary = (id: string, kind: LibraryKind, cursor?: string) =>
  get<{ items: LibraryItem[]; nextCursor: string | null }>(`/conversations/${id}/library${qs({ kind, cursor })}`);
