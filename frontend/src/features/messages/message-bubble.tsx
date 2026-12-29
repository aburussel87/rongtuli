'use client';
import { useRef } from 'react';
import { MoreVertical, Reply, Smile } from '@/components/icons';
import { tickOf } from '@/lib/chat-message';
import type { Message, MessageAttachment, ThreadPerson } from '@/lib/types';
import { ReceivedWarning } from '@/features/protect/off-platform-warning';
import { RequestCard } from '@/features/ownership/request-card';
import { BubbleFiles } from './bubble-files';
import { clock } from './chat-time';
import type { MenuMode } from './message-menu';
import { MessageText } from './message-text';
import { TickIcon } from './tick-icon';
import { useMessageTouch } from './use-message-touch';

export interface MessageActions {
  onReply: (m: Message) => void;
  /** Opens a message's options beside where it is on screen. */
  onMenu: (menu: { m: Message; rect: DOMRect; mode: MenuMode; html?: string }) => void;
  onShowReactions: (m: Message) => void;
  /** Scrolls to the message a reply answers. */
  onJump: (id: string) => void;
  onRetry: (m: Message) => void;
  onDiscard: (m: Message) => void;
  onOpenPhoto: (photos: MessageAttachment[], index: number) => void;
}

const first = (name: string | undefined) => name?.split(' ')[0] ?? 'Someone';

/** "You replied to Mira", above a reply. */
function replyLabel(m: Message, myId: string | undefined): string {
  const from = m.sender?.id;
  const to = m.replyTo?.sender;
  if (from === myId) return to?.id === myId ? 'You replied to yourself' : `You replied to ${first(to?.displayName)}`;
  const name = first(m.sender?.displayName);
  return to?.id === myId ? `${name} replied to you` : `${name} replied to ${to?.id === from ? 'their own message' : first(to?.displayName)}`;
}

const reactionsIn = (m: Message) => [...new Set((m.reactions ?? []).map((r) => r.emoji))];

/** One message: what it answers, its photos, files and text, the time with ticks, and reactions. */
export function MessageBubble({ m, conversationId, others, myId, startsRun, endsRun, flash, selected, actions }: {
  m: Message;
  conversationId: string;
  others: ThreadPerson[];
  myId: string | undefined;
  /** First and last of a block of messages by the same person. */
  startsRun: boolean;
  endsRun: boolean;
  /** Lit up for a moment, after jumping to it. */
  flash: boolean;
  /** Its options are open. */
  selected: boolean;
  actions: MessageActions;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mine = m.sender?.id === myId;
  const canAct = !m.deleted && !m.pending && !m.failed;
  const files = m.attachments ?? [];
  const photos = files.some((f) => f.kind === 'IMAGE');
  const reacted = m.reactions?.length ?? 0;

  const openMenu = (mode: MenuMode) => {
    if (!box.current) return;
    // Held on a phone: a copy of the message is shown lifted above the dimmed chat.
    const html = mode === 'hold' ? box.current.outerHTML : undefined;
    actions.onMenu({ m, rect: box.current.getBoundingClientRect(), mode, html });
  };
  const touch = useMessageTouch({
    enabled: canAct,
    onHold: () => {
      navigator.vibrate?.(12);
      openMenu('hold');
    },
    onSwipe: () => actions.onReply(m),
  });

  const tool = 'rounded-full p-1.5 transition hover:bg-line hover:text-ink';
  const tools = canAct && (
    <div className={`hidden shrink-0 items-center gap-0.5 self-center text-muted [@media(hover:hover)]:group-focus-within:flex [@media(hover:hover)]:group-hover:flex ${selected ? '[@media(hover:hover)]:flex' : ''} ${mine ? '' : 'flex-row-reverse'}`}>
      <button type="button" className={tool} onClick={() => openMenu('more')} aria-label="More" title="More">
        <MoreVertical size={16} />
      </button>
      <button type="button" className={tool} onClick={() => actions.onReply(m)} aria-label="Reply" title="Reply">
        <Reply size={16} />
      </button>
      <button type="button" className={tool} onClick={() => openMenu('react')} aria-label="React" title="React">
        <Smile size={16} />
      </button>
    </div>
  );
  const corner = mine ? (endsRun ? 'rounded-br-md' : 'rounded-r-md') : endsRun ? 'rounded-bl-md' : 'rounded-l-md';
  const meta = (
    <span className={`ml-2 inline-flex translate-y-1 select-none items-center gap-1 whitespace-nowrap text-[10px] ${mine ? 'text-white/75' : 'text-muted'}`}>
      {m.editedAt && <span>Edited ·</span>}
      {clock(m.createdAt)}
      {mine && <TickIcon tick={tickOf(m, others)} seen="text-cyan-300" />}
    </span>
  );

  return (
    <div
      data-msg={m.id}
      className={`group relative flex items-end gap-2 rounded-2xl transition-colors duration-700 [touch-action:pan-y] ${mine ? 'justify-end' : 'justify-start'} ${startsRun || m.replyTo ? 'mt-3' : 'mt-0.5'} ${flash ? 'bg-warn-soft' : ''}`}
      {...touch.row}
    >
      {touch.dx > 0 && <Reply size={16} className="absolute left-1 top-1/2 -translate-y-1/2 text-primary" style={{ opacity: touch.ready }} />}
      {mine && tools}
      <div
        ref={box}
        className={`flex min-w-0 max-w-[85%] flex-col transition-transform duration-150 [-webkit-touch-callout:none] sm:max-w-[70%] [@media(hover:none)]:select-none ${mine ? 'items-end' : 'items-start'}`}
        style={touch.dx ? { transform: `translateX(${touch.dx}px)` } : undefined}
        {...touch.bubble}
      >
        {m.replyTo && !m.deleted && (
          <>
            <span className={`mb-0.5 flex items-center gap-1 text-[11px] text-muted ${mine ? 'mr-1' : 'ml-3'}`}>
              <Reply size={12} />
              {replyLabel(m, myId)}
            </span>
            <button
              type="button"
              onClick={() => actions.onJump(m.replyTo!.id)}
              aria-label={`Show the message this replies to: ${m.replyTo.preview}`}
              className="-mb-2.5 flex max-w-full rounded-2xl bg-line/80 px-3.5 pb-4 pt-2 text-left text-xs text-ink-2 transition hover:bg-line"
            >
              <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{m.replyTo.preview}</span>
            </button>
          </>
        )}
        {m.deleted ? (
          <span className="rounded-2xl border border-line bg-surface px-3.5 py-2 text-sm italic text-muted">{mine ? 'You unsent a message' : 'Message unsent'}</span>
        ) : (
          <div
            data-bubble
            className={`relative min-w-0 max-w-full overflow-hidden rounded-2xl ${photos ? 'w-64 sm:w-72' : ''} ${corner} ${mine ? 'bg-primary text-white' : 'bg-surface text-ink shadow-sm'} ${m.failed ? 'opacity-80' : ''}`}
          >
            {files.length > 0 && <BubbleFiles conversationId={conversationId} items={files} mine={mine} sending={!canAct} onOpenPhoto={actions.onOpenPhoto} />}
            {m.body ? (
              <div className="whitespace-pre-wrap px-3.5 py-2 text-sm leading-relaxed [overflow-wrap:anywhere]">
                <MessageText body={m.body} mine={mine} />
                {meta}
              </div>
            ) : (
              <p className="flex justify-end px-3 pb-1.5 pt-0.5">{meta}</p>
            )}
            {m.pending && files.length > 0 && (
              <span className="absolute inset-x-0 bottom-0 h-1 bg-white/25" role="progressbar" aria-label="Uploading" aria-valuenow={Math.round(m.progress ?? 0)}>
                <span className="block h-full bg-white transition-all" style={{ width: `${m.progress ?? 0}%` }} />
              </span>
            )}
          </div>
        )}
        {m.requestId && !m.deleted && <RequestCard id={m.requestId} />}
        {!mine && !m.deleted && <ReceivedWarning text={m.body} />}
        {reacted > 0 && !m.deleted && (
          <button
            type="button"
            onClick={() => actions.onShowReactions(m)}
            aria-label={`${reacted === 1 ? '1 reaction' : `${reacted} reactions`} ${reactionsIn(m).join(' ')}: see who reacted`}
            className={`relative z-[1] -mt-1 flex items-center gap-0.5 rounded-full bg-surface px-1.5 py-0.5 text-[13px] leading-5 shadow ring-2 ring-page transition hover:scale-105 ${mine ? 'mr-2' : 'ml-2'}`}
          >
            {reactionsIn(m)
              .slice(0, 3)
              .map((e) => (
                <span key={e}>{e}</span>
              ))}
            {reacted > 1 && <span className="ml-0.5 text-[11px] font-semibold text-muted">{reacted}</span>}
          </button>
        )}
        {m.failed && (
          <span className="mt-1 flex gap-3 text-[11px] font-semibold">
            <button type="button" className="text-bad" onClick={() => actions.onRetry(m)}>
              Not sent · Tap to retry
            </button>
            <button type="button" className="text-muted" onClick={() => actions.onDiscard(m)}>
              Remove
            </button>
          </span>
        )}
      </div>
      {!mine && tools}
    </div>
  );
}
