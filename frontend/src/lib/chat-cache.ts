import type { QueryClient } from '@tanstack/react-query';
import type { ConversationSummary, Message, Thread } from './types';

/**
 * Puts a new message straight into the cached thread and inbox (from the socket, or from my own
 * send), so nothing has to be re-fetched. Safe to call twice for the same message.
 */
export function addMessageToCache(qc: QueryClient, conversationId: string, message: Message, myId: string | undefined) {
  qc.setQueryData<Thread>(['thread', conversationId], (t) =>
    t && !t.messages.some((m) => m.id === message.id) ? { ...t, messages: [...t.messages, message] } : t,
  );

  const mine = message.sender?.id === myId;
  let known = false;
  qc.setQueryData<ConversationSummary[]>(['conversations'], (list) => {
    if (!list) return list;
    const i = list.findIndex((c) => c.id === conversationId);
    if (i < 0) return list;
    known = true;
    const c = list[i];
    if (c.lastMessage && new Date(c.lastMessage.createdAt) > new Date(message.createdAt)) return list; // older than what we show
    const updated: ConversationSummary = {
      ...c,
      lastMessageAt: message.createdAt,
      lastMessage: { body: message.body, isSystem: message.isSystem, senderId: message.sender?.id ?? null, createdAt: message.createdAt },
      unread: mine ? false : true,
    };
    // Newest conversation first, like the server orders it.
    return [updated, ...list.slice(0, i), ...list.slice(i + 1)];
  });
  // A brand-new conversation isn't in the inbox yet: that one needs a fetch.
  if (!known) void qc.invalidateQueries({ queryKey: ['conversations'] });
  if (!mine) void qc.invalidateQueries({ queryKey: ['counts'] });
}

/** I read a conversation (here or in another tab): clear its unread dot and the badge. */
export function markReadInCache(qc: QueryClient, conversationId: string) {
  qc.setQueryData<ConversationSummary[]>(['conversations'], (list) =>
    list?.map((c) => (c.id === conversationId && c.unread ? { ...c, unread: false } : c)),
  );
  void qc.invalidateQueries({ queryKey: ['counts'] });
}
