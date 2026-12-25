'use client';
import { Fragment } from 'react';
import type { Message, ThreadPerson } from '@/lib/types';
import { dayLabel, newDay, sameRun } from './chat-time';
import { MessageBubble, type MessageActions } from './message-bubble';

/** The messages, oldest first: a label above each day, and one person's messages in a row as a block. */
export function MessageList({ conversationId, msgs, others, myId, flash, selected, actions }: {
  conversationId: string;
  msgs: Message[];
  others: ThreadPerson[];
  myId: string | undefined;
  flash: string | null;
  selected: string | undefined;
  actions: MessageActions;
}) {
  // "Seen" goes under my latest message, once everyone has seen it.
  const lastMine = msgs.findLast((m) => m.sender?.id === myId && !m.isSystem && !m.pending && !m.failed);
  const seen = !!lastMine && others.length > 0 && others.every((p) => !!p.lastReadAt && p.lastReadAt >= lastMine.createdAt);
  return msgs.map((m, i) => (
    <Fragment key={m.clientId ?? m.id}>
      {newDay(msgs[i - 1], m) && (
        <div className="my-3 flex justify-center">
          <span className="rounded-full bg-surface px-3 py-1 text-[11px] font-semibold text-muted shadow-sm">{dayLabel(m.createdAt)}</span>
        </div>
      )}
      {m.isSystem ? (
        <p data-msg={m.id} className="my-2 px-6 text-center text-xs text-muted [overflow-wrap:anywhere]">
          {m.body}
        </p>
      ) : (
        <MessageBubble
          m={m}
          conversationId={conversationId}
          others={others}
          myId={myId}
          startsRun={!sameRun(msgs[i - 1], m)}
          endsRun={!sameRun(m, msgs[i + 1])}
          flash={flash === m.id}
          selected={selected === m.id}
          actions={actions}
        />
      )}
      {seen && m.id === lastMine.id && <p className="mb-1 mt-0.5 text-right text-[11px] text-muted">Seen</p>}
    </Fragment>
  ));
}
