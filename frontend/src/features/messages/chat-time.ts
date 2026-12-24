import type { Message } from '@/lib/types';

/** A pause longer than this starts a new group with a time line above it. */
const GROUP_GAP_MS = 10 * 60_000;

export const gapAfter = (a: Message, b: Message) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() > GROUP_GAP_MS;

export const sameSender = (a: Message, b: Message) => !a.isSystem && !b.isSystem && a.sender?.id === b.sender?.id;

/** "3:45 PM" today, "Mon 3:45 PM" this week, "Dec 3, 3:45 PM" this year, else with the year. */
export function chatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return time;
  if (now.getTime() - d.getTime() < 6 * 86_400_000) return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${time}`;
  const sameYear = d.getFullYear() === now.getFullYear();
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })}, ${time}`;
}

export const fullTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
