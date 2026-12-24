'use client';
import { Avatar } from '@/components/ui';
import type { Message, ThreadPerson } from '@/lib/types';
import { chatTime, gapAfter, sameSender } from './chat-time';
import { MessageBubble, type MessageActions } from './message-bubble';
import { TypingBubble } from './typing-bubble';

function TimeLine({ at }: { at: string }) {
  return <p className="mb-2 mt-4 text-center text-[11px] font-semibold text-muted first:mt-0">{chatTime(at)}</p>;
}

export function MessageList({ conversationId, msgs, others, typingPeople, myId, actions }: {
  conversationId: string;
  msgs: Message[];
  others: ThreadPerson[];
  typingPeople: ThreadPerson[];
  myId: string | undefined;
  actions: MessageActions;
}) {
  const names = new Map(others.map((p) => [p.id, p.displayName]));
  if (myId) names.set(myId, 'You');
  // Read receipt: shown under my latest message.
  const myLast = [...msgs].reverse().find((m) => !m.isSystem && m.sender?.id === myId);
  const lastOverall = [...msgs].reverse().find((m) => !m.isSystem);
  const seenBy = myLast
    ? others.filter((p) => p.lastReadAt && new Date(p.lastReadAt).getTime() >= new Date(myLast.createdAt).getTime())
    : [];
  const receipt = myLast && myLast.id === lastOverall?.id ? (seenBy.length ? (others.length > 1 ? `Seen by ${seenBy.map((p) => p.displayName.split(' ')[0]).join(', ')}` : 'Seen') : 'Sent') : null;

  return (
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
        const mine = m.sender?.id === myId;
        const corners = mine
          ? `${sameAsPrev ? 'rounded-tr-md' : ''} ${sameAsNext ? 'rounded-br-md' : ''}`
          : `${sameAsPrev ? 'rounded-tl-md' : ''} ${sameAsNext ? 'rounded-bl-md' : ''}`;
        return (
          <li key={m.id} id={`message-${m.id}`} className={`rounded-2xl transition-colors duration-500 ${sameAsPrev ? 'mt-0.5' : 'mt-3 first:mt-0'}`}>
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
              <MessageBubble m={m} conversationId={conversationId} mine={mine} first={i === 0} corners={corners} names={names} myId={myId} actions={actions} />
            </div>
            {m.id === myLast?.id && receipt && (
              <p className={`mt-1 text-right text-[11px] ${seenBy.length ? 'font-semibold text-primary' : 'text-muted'}`}>{receipt}</p>
            )}
          </li>
        );
      })}
      <TypingBubble people={typingPeople} />
    </ul>
  );
}
