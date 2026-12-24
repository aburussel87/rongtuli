import type { QueryClient } from '@tanstack/react-query';
import { get, qs } from './api';
import type { Thread } from './types';

/**
 * Loads a conversation's latest messages. While the tab is hidden it asks the API not to mark it
 * read, so the other person only sees "Seen" once it's actually on screen. Older messages that were
 * already scrolled to are kept, so a refresh doesn't make the chat jump.
 */
export async function fetchThread(qc: QueryClient, id: string): Promise<Thread> {
  const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  const latest = await get<Thread>(`/conversations/${id}${hidden ? '?markRead=false' : ''}`);
  const shown = qc.getQueryData<Thread>(['thread', id]);
  const joins = shown?.messages.findIndex((m) => m.id === latest.messages[0]?.id) ?? -1;
  // Not joined up: so much arrived meanwhile that there would be a gap. Then start from the latest again.
  if (!shown || joins < 1) return latest;
  return { ...latest, messages: [...shown.messages.slice(0, joins), ...latest.messages], hasMore: shown.hasMore };
}

/** The 50 messages before `before` (a message's time). */
export const fetchOlder = (id: string, before: string) => get<Thread>(`/conversations/${id}${qs({ before })}`);
