import type { QueryClient } from '@tanstack/react-query';
import { messagePreview, UNSENT } from './chat-message';
import type { ConversationSummary, Message, Thread, ThreadPerson } from './types';

/** The chat on screen in this tab, if any: its new messages are read as they arrive. */
let viewing: string | null = null;
export const setViewing = (conversationId: string | null) => void (viewing = conversationId);
const isOnScreen = (conversationId: string) => viewing === conversationId && document.visibilityState === 'visible';

const patchMessages = (qc: QueryClient, conversationId: string, fn: (m: Message) => Message) =>
  qc.setQueryData<Thread>(['thread', conversationId], (t) => t && { ...t, messages: t.messages.map(fn) });

const isSame = (a: Message, b: Message) => a.id === b.id || (!!b.clientId && a.clientId === b.clientId);

/** Adds a message to the cached chat, or replaces the copy it already shows (mine, while it was being sent). */
export function upsertInThread(qc: QueryClient, conversationId: string, message: Message) {
  qc.setQueryData<Thread>(['thread', conversationId], (t) => {
    if (!t) return t;
    if (!t.messages.some((m) => isSame(m, message))) return { ...t, messages: [...t.messages, message] };
    return { ...t, messages: t.messages.map((m) => (isSame(m, message) ? { ...message, attachments: keepLocal(m, message) } : m)) };
  });
}

/** My photos stay on screen from this device once sent, instead of loading again. */
const keepLocal = (shown: Message, saved: Message) =>
  saved.attachments?.map((a, i) => {
    const localUrl = a.localUrl ?? shown.attachments?.[i]?.localUrl;
    return localUrl && a.kind === 'IMAGE' ? { ...a, localUrl } : a;
  });

/** How much of my message's files has gone up. */
export const setProgressInCache = (qc: QueryClient, conversationId: string, clientId: string, progress: number) =>
  patchMessages(qc, conversationId, (m) => (m.clientId === clientId && m.pending ? { ...m, progress } : m));

/** Takes a message of mine that couldn't be sent off the screen. */
export const dropFromThread = (qc: QueryClient, conversationId: string, id: string) =>
  qc.setQueryData<Thread>(['thread', conversationId], (t) => t && { ...t, messages: t.messages.filter((m) => m.id !== id) });

/**
 * Puts a new message straight into the cached thread and inbox (from the socket, or from my own
 * send), so nothing has to be re-fetched. Safe to call twice for the same message.
 */
export function addMessageToCache(qc: QueryClient, conversationId: string, message: Message, myId: string | undefined) {
  upsertInThread(qc, conversationId, message);
  if (message.attachments?.length || /https?:\/\//i.test(message.body)) void qc.invalidateQueries({ queryKey: ['library', conversationId] });

  const mine = message.sender?.id === myId;
  const seen = mine || isOnScreen(conversationId);
  let known = false;
  qc.setQueryData<ConversationSummary[]>(['conversations'], (list) => {
    if (!list) return list;
    const i = list.findIndex((c) => c.id === conversationId);
    if (i < 0) return list;
    known = true;
    const c = list[i];
    // Already there, or older than what we show.
    if (c.lastMessage && (c.lastMessage.id === message.id || c.lastMessage.createdAt > message.createdAt)) return list;
    const updated: ConversationSummary = {
      ...c,
      lastMessageAt: message.createdAt,
      lastMessage: { id: message.id, body: messagePreview(message), isSystem: message.isSystem, senderId: message.sender?.id ?? null, createdAt: message.createdAt },
      unread: !seen,
      unreadCount: seen ? 0 : (c.unreadCount ?? 0) + 1,
    };
    // Newest conversation first, like the server orders it.
    return [updated, ...list.slice(0, i), ...list.slice(i + 1)];
  });
  // A brand-new conversation isn't in the inbox yet: that one needs a fetch.
  if (!known) void qc.invalidateQueries({ queryKey: ['conversations'] });
  if (!seen) void qc.invalidateQueries({ queryKey: ['counts'] });
}

/** A message's text was changed: here, in replies that quote it, and in the inbox. */
export function setEditedInCache(qc: QueryClient, e: { conversationId: string; messageId: string; body: string; editedAt: string | null }) {
  const quote = e.body && (e.body.length > 140 ? `${e.body.slice(0, 139)}…` : e.body);
  patchMessages(qc, e.conversationId, (m) => {
    if (m.id === e.messageId) return { ...m, body: e.body, editedAt: e.editedAt };
    return quote && m.replyTo?.id === e.messageId ? { ...m, replyTo: { ...m.replyTo, preview: quote } } : m;
  });
  if (e.body) {
    qc.setQueryData<ConversationSummary[]>(['conversations'], (list) =>
      list?.map((c) => (c.id === e.conversationId && c.lastMessage?.id === e.messageId ? { ...c, lastMessage: { ...c.lastMessage, body: e.body } } : c)),
    );
  }
}

/** Someone's messages reached a device of theirs, or were read, up to a time: moves the ticks in the chat and the inbox. */
export function setReceiptInCache(qc: QueryClient, r: { conversationId: string; userId: string; at: string }, what: 'lastDeliveredAt' | 'lastReadAt') {
  const mark = (p: ThreadPerson) => (p.id === r.userId ? { ...p, [what]: r.at } : p);
  qc.setQueryData<Thread>(['thread', r.conversationId], (t) => t && { ...t, participants: t.participants.map(mark) });
  qc.setQueryData<ConversationSummary[]>(['conversations'], (list) => list?.map((c) => (c.id === r.conversationId ? { ...c, with: c.with.map(mark) } : c)));
}

/** Someone's reaction to a message changed (mine or, from the socket, anyone's). Null takes it back. */
export function setReactionInCache(qc: QueryClient, r: { conversationId: string; messageId: string; userId: string; emoji: string | null }) {
  qc.setQueryData<Thread>(['thread', r.conversationId], (t) =>
    t && {
      ...t,
      messages: t.messages.map((m) => {
        if (m.id !== r.messageId) return m;
        const others = (m.reactions ?? []).filter((x) => x.userId !== r.userId);
        return { ...m, reactions: r.emoji ? [...others, { userId: r.userId, emoji: r.emoji }] : others };
      }),
    },
  );
}

/** A message was deleted for everyone: blank it, and the replies that quote it. */
export function markDeletedInCache(qc: QueryClient, r: { conversationId: string; messageId: string }) {
  qc.setQueryData<Thread>(['thread', r.conversationId], (t) =>
    t && {
      ...t,
      messages: t.messages.map((m) => {
        if (m.id === r.messageId) return { ...m, deleted: true, body: '', attachments: [], reactions: [] };
        return m.replyTo?.id === r.messageId ? { ...m, replyTo: { ...m.replyTo, preview: UNSENT } } : m;
      }),
    },
  );
  void qc.invalidateQueries({ queryKey: ['conversations'] });
  void qc.invalidateQueries({ queryKey: ['library', r.conversationId] });
}

/** Adds an older page at the top of a chat. */
export function addOlderToCache(qc: QueryClient, conversationId: string, older: Thread) {
  qc.setQueryData<Thread>(['thread', conversationId], (t) => {
    if (!t) return t;
    const have = new Set(t.messages.map((m) => m.id));
    return { ...t, messages: [...older.messages.filter((m) => !have.has(m.id)), ...t.messages], hasMore: older.hasMore };
  });
}

/** I read a conversation (here or in another tab): clear its unread dot and the badge. */
export function markReadInCache(qc: QueryClient, conversationId: string) {
  qc.setQueryData<ConversationSummary[]>(['conversations'], (list) =>
    list?.map((c) => (c.id === conversationId && c.unread ? { ...c, unread: false, unreadCount: 0 } : c)),
  );
  void qc.invalidateQueries({ queryKey: ['counts'] });
}
