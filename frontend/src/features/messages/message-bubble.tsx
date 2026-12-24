'use client';
import { useEffect, useRef, useState } from 'react';
import { Reply, Smile, Trash } from '@/components/icons';
import { REACTIONS } from '@/lib/chat-message';
import type { Message } from '@/lib/types';
import { fullTime } from './chat-time';
import { MessageAttachments } from './message-attachments';

export interface MessageActions {
  onReply: (m: Message) => void;
  onReact: (m: Message, emoji: string | null) => void;
  /** My own messages only. */
  onDelete: (m: Message) => void;
  /** Scrolls to the message a reply answers. */
  onShow: (id: string) => void;
}

/** "❤️👍 3": the different emojis, and how many people reacted. */
function ReactionCount({ m, names, onClick }: { m: Message; names: Map<string, string>; onClick: () => void }) {
  const list = m.reactions ?? [];
  if (!list.length) return null;
  const who = list.map((r) => `${names.get(r.userId) ?? 'Someone'} ${r.emoji}`).join(', ');
  return (
    <button type="button" onClick={onClick} title={who} aria-label={`Reactions: ${who}`} className="relative z-10 -mt-2 flex items-center gap-1 rounded-full border border-line bg-surface px-1.5 py-0.5 text-xs shadow-[var(--shadow-soft)]">
      <span>{[...new Set(list.map((r) => r.emoji))].join('')}</span>
      {list.length > 1 && <span className="font-semibold text-muted">{list.length}</span>}
    </button>
  );
}

/**
 * One message with what it answers, its photos and files, and reactions. Reply and react buttons show
 * on hover with a mouse, and after a tap on a phone.
 */
export function MessageBubble({ m, conversationId, mine, first, corners, names, myId, actions }: {
  m: Message;
  conversationId: string;
  mine: boolean;
  /** The top message: its emoji picker opens downwards, as there is no room above. */
  first: boolean;
  corners: string;
  names: Map<string, string>;
  myId: string | undefined;
  actions: MessageActions;
}) {
  const [open, setOpen] = useState<'no' | 'buttons' | 'emojis'>('no');
  const box = useRef<HTMLDivElement>(null);
  const myEmoji = (m.reactions ?? []).find((r) => r.userId === myId)?.emoji;
  const files = m.attachments ?? [];

  useEffect(() => {
    if (open === 'no') return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen('no');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen('no');
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (m.deleted) {
    return <p className="rounded-[20px] border border-line px-3.5 py-2 text-sm italic text-muted">{mine ? 'You deleted a message' : 'Message deleted'}</p>;
  }

  const action = 'rounded-full p-1.5 text-muted hover:bg-surface hover:text-ink';
  return (
    <div ref={box} className={`group flex min-w-0 max-w-[88%] items-center gap-1 sm:max-w-[75%] ${mine ? 'flex-row-reverse' : ''}`}>
      <div className={`relative flex min-w-0 flex-col ${mine ? 'items-end' : 'items-start'}`}>
        {m.replyTo && (
          <button
            type="button"
            onClick={() => actions.onShow(m.replyTo!.id)}
            className="-mb-2 max-w-full rounded-2xl bg-surface-2 px-3 pb-3 pt-1.5 text-left text-xs text-muted"
          >
            <span className="block font-semibold">{m.replyTo.sender ? (m.replyTo.sender.id === myId ? 'You' : m.replyTo.sender.displayName) : 'Deleted account'}</span>
            <span className="line-clamp-2 break-words">{m.replyTo.preview}</span>
          </button>
        )}
        <div className={`relative flex max-w-full flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`} title={fullTime(m.createdAt)}>
          {files.length > 0 && <MessageAttachments conversationId={conversationId} items={files} />}
          {m.body && (
            <div
              onClick={() => setOpen((o) => (o === 'no' ? 'buttons' : 'no'))}
              className={`w-fit max-w-full whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-[15px] leading-snug ${corners} ${
                mine ? 'bg-primary text-white' : 'bg-surface text-ink shadow-[var(--shadow-soft)]'
              }`}
            >
              {m.body}
            </div>
          )}
        </div>
        <ReactionCount m={m} names={names} onClick={() => setOpen('emojis')} />
        {open === 'emojis' && (
          <div role="group" aria-label="React" className={`absolute z-20 flex rounded-full border border-line bg-surface p-1 shadow-lg ${mine ? 'right-0' : 'left-0'} ${first ? 'top-full mt-1' : 'bottom-full mb-1'}`}>
            {REACTIONS.map((e) => (
              <button
                key={e}
                type="button"
                aria-label={`React ${e}`}
                aria-pressed={e === myEmoji}
                onClick={() => {
                  actions.onReact(m, e === myEmoji ? null : e);
                  setOpen('no');
                }}
                className={`h-9 w-9 rounded-full text-xl transition hover:scale-110 ${e === myEmoji ? 'bg-primary-soft' : 'hover:bg-surface-2'}`}
              >
                {e}
              </button>
            ))}
          </div>
        )}
      </div>
      {/* Photo-only messages have no text to tap, so on touch screens their buttons are always there. */}
      <div className={`flex shrink-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 ${open === 'no' ? (m.body ? 'opacity-0' : 'opacity-0 pointer-coarse:opacity-100') : ''} ${m.body && open === 'no' ? 'pointer-coarse:hidden' : ''}`}>
        <button type="button" className={action} aria-label="React" aria-expanded={open === 'emojis'} onClick={() => setOpen((o) => (o === 'emojis' ? 'no' : 'emojis'))}>
          <Smile size={18} />
        </button>
        <button
          type="button"
          className={action}
          aria-label="Reply"
          onClick={() => {
            setOpen('no');
            actions.onReply(m);
          }}
        >
          <Reply size={18} />
        </button>
        {mine && (
          <button
            type="button"
            className={action}
            aria-label="Delete"
            onClick={() => {
              setOpen('no');
              actions.onDelete(m);
            }}
          >
            <Trash size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
