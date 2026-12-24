'use client';
import Link from 'next/link';
import { Avatar } from '@/components/ui';
import { tickOf } from '@/lib/chat-message';
import { useTyping } from '@/lib/presence';
import type { ConversationSummary } from '@/lib/types';
import { shortTime } from './chat-time';
import { PresenceDot } from './presence';
import { TickIcon } from './tick-icon';

/** One chat in the list: who, their latest message with ticks or "typing…", when, and how many are unread. */
export function ConversationRow({ c, myId, active }: { c: ConversationSummary; myId: string | undefined; active: boolean }) {
  const who = c.with[0];
  const typing = useTyping(c.id).some((id) => id !== myId);
  const last = c.lastMessage;
  const mine = !!last && !last.isSystem && last.senderId === myId;
  const unread = active ? 0 : (c.unreadCount ?? Number(c.unread));
  return (
    <Link href={`/messages/${c.id}`} aria-current={active ? 'page' : undefined} className={`flex w-full items-center gap-3 rounded-xl px-2 py-2.5 transition ${active ? 'bg-primary-soft' : 'hover:bg-surface'}`}>
      <span className="relative shrink-0">
        <Avatar name={who?.displayName ?? '?'} username={who?.username} url={who?.avatarUrl} size={44} />
        {who && <PresenceDot userId={who.id} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={`min-w-0 flex-1 truncate text-sm ${unread ? 'font-bold' : 'font-semibold'}`}>{who?.displayName ?? 'Deleted account'}</span>
          {last && <span className={`shrink-0 text-[11px] ${unread ? 'font-semibold text-primary' : 'text-muted'}`}>{shortTime(last.createdAt)}</span>}
        </span>
        {c.commission && (
          <span className="block truncate text-[11px] font-semibold text-primary">
            #{c.commission.number} {c.commission.title}
          </span>
        )}
        <span className="mt-0.5 flex items-center gap-1.5 text-xs">
          {typing ? (
            <span className="min-w-0 flex-1 truncate font-medium text-primary">typing…</span>
          ) : (
            <>
              {mine && (
                <span className="text-muted">
                  <TickIcon tick={tickOf(last, c.with)} seen="text-primary" />
                </span>
              )}
              <span className={`min-w-0 flex-1 truncate ${unread ? 'font-semibold text-ink' : 'text-muted'}`}>{last ? `${mine ? 'You: ' : ''}${last.body}` : 'No messages yet'}</span>
            </>
          )}
          {unread > 0 && (
            <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white" aria-label={`${unread} unread`}>
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
