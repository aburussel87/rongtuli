import type { Message } from '@/lib/types';

/** Messages from one person this close together are drawn as one block. */
const RUN_GAP_MS = 5 * 60_000;

const day = (iso: string) => new Date(iso).toDateString();
export const newDay = (a: Message | undefined, b: Message) => !a || day(a.createdAt) !== day(b.createdAt);

export const sameRun = (a: Message | undefined, b: Message | undefined) =>
  !!a && !!b && !a.isSystem && !b.isSystem && a.sender?.id === b.sender?.id && !newDay(a, b) && new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() < RUN_GAP_MS;

/** "10:42", in a message. */
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** "Today", "Yesterday", "Mon, 12 Dec": above a day's messages. */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

/** "10:42" today, "Mon" this week, "12 Dec" before that: in the list of chats. */
export function shortTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return clock(iso);
  if (now.getTime() - d.getTime() < 6 * 86_400_000) return d.toLocaleDateString('en-GB', { weekday: 'short' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : '2-digit' });
}
