import { get } from './api';
import type { Thread } from './types';

/**
 * Loads a conversation. While the tab is hidden it asks the API not to mark it read, so the other
 * person only sees "Seen" once it's actually on screen.
 */
export function fetchThread(id: string): Promise<Thread> {
  const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  return get<Thread>(`/conversations/${id}${hidden ? '?markRead=false' : ''}`);
}
