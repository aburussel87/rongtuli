'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from '@/components/icons';
import { Avatar, ErrorBox, Loader } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { fetchThread } from '@/lib/chat';
import { dropFromThread, setViewing } from '@/lib/chat-cache';
import { canEdit } from '@/lib/chat-message';
import { useTyping } from '@/lib/presence';
import { useToast } from '@/lib/toast';
import type { Message, MessageAttachment } from '@/lib/types';
import { ChatLibrary } from './chat-library';
import { DeleteMessage } from './delete-message';
import type { MessageActions } from './message-bubble';
import { MessageComposer, type ComposerHandle } from './message-composer';
import { MessageList } from './message-list';
import { MessageMenu } from './message-menu';
import { PhotoViewer } from './photo-viewer';
import { ReactionsList } from './reactions-list';
import { forgetFiles, sendMessage } from './send-message';
import { ThreadHeader } from './thread-header';
import { TypingBubble } from './typing-bubble';
import { useMarkRead } from './use-mark-read';
import { useReact } from './use-react';
import { useThreadScroll } from './use-thread-scroll';

type Menu = Parameters<MessageActions['onMenu']>[0];

/**
 * A chat: header, messages and message box, filling the height it is given. Give it a `key` per
 * chat. Everything in it is live over the socket: messages, edits, reactions, ticks, typing and
 * who is active.
 */
export function ThreadView({ id, backHref, showCommission = false }: { id: string; backHref?: string; showCommission?: boolean }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const thread = useQuery({ queryKey: ['thread', id], queryFn: () => fetchThread(qc, id) });
  const msgs = thread.data?.messages ?? [];
  const people = thread.data?.participants ?? [];
  const others = people.filter((p) => p.id !== me?.id);
  const other = others[0];
  const typingIds = useTyping(id);
  const typing = others.filter((p) => typingIds.includes(p.id));
  const scroll = useThreadScroll(id, thread.data, me?.id, typing.length > 0);
  const react = useReact(id);
  const composer = useRef<ComposerHandle>(null);

  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [deleting, setDeleting] = useState<Message | null>(null);
  const [reactionsOf, setReactionsOf] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ photos: MessageAttachment[]; index: number } | null>(null);
  const [library, setLibrary] = useState(false);
  const [dragging, setDragging] = useState(false);

  useMarkRead(id, me?.id, thread.data && (msgs.at(-1)?.id ?? null));
  useEffect(() => {
    setViewing(id);
    return () => setViewing(null);
  }, [id]);

  const reply = (m: Message) => {
    setEditing(null);
    setReplyTo(m);
    composer.current?.focus();
  };
  const jump = async (messageId: string) => {
    if (!(await scroll.jumpTo(messageId))) toast('That message is no longer in this chat');
  };
  const myEmoji = (m: Message) => m.reactions?.find((r) => r.userId === me?.id)?.emoji;
  const actions: MessageActions = {
    onReply: reply,
    onMenu: (next) => {
      // The keyboard would cover the bar at the bottom.
      if (next.mode === 'hold' && window.matchMedia('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur();
      setMenu(next);
    },
    onShowReactions: (m) => setReactionsOf(m.id),
    onJump: (messageId) => void jump(messageId),
    onRetry: (m) => void sendMessage(qc, id, m).catch((e: Error) => toast(e.message, { tone: 'bad' })),
    onDiscard: (m) => {
      forgetFiles(m);
      dropFromThread(qc, id, m.id);
    },
    onOpenPhoto: (photos, index) => setViewer({ photos, index }),
  };
  const copy = (m: Message) =>
    void navigator.clipboard?.writeText(m.body).then(
      () => toast('Copied', { tone: 'good' }),
      () => toast('Couldn’t copy', { tone: 'bad' }),
    );
  const reacted = msgs.find((m) => m.id === reactionsOf);

  return (
    <div
      className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-surface font-chat"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDragging(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setDragging(false);
        composer.current?.addFiles([...e.dataTransfer.files]);
      }}
    >
      <ThreadHeader person={other} typing={typing.length > 0} commission={showCommission ? thread.data?.commission : null} backHref={backHref} onLibrary={() => setLibrary(true)} />

      <p className="shrink-0 border-b border-line bg-surface px-3 py-1.5 text-center text-[11.5px] text-muted">
        Deal and pay on Tulio only.{' '}
        <Link href="/legal/protect#off-platform" target="_blank" className="font-semibold text-primary hover:underline">
          Why
        </Link>
      </p>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={scroll.box} onScroll={scroll.onScroll} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain bg-page px-3 py-4 sm:px-5" tabIndex={-1}>
          {thread.isLoading && (
            <div className="grid h-full place-items-center">
              <Loader />
            </div>
          )}
          <ErrorBox error={thread.error} />
          {scroll.loadingOlder && (
            <div className="flex justify-center">
              <Loader size="sm" label="Loading older messages" />
            </div>
          )}
          {scroll.olderFailed && !scroll.loadingOlder && (
            <p className="text-center">
              <button type="button" className="btn btn-soft btn-sm" onClick={scroll.retryOlder}>
                Couldn&apos;t load older messages. Try again
              </button>
            </p>
          )}
          {thread.data && !thread.data.hasMore && msgs.length > 0 && other && <p className="pb-4 text-center text-xs text-muted">This is the start of your chat with {other.displayName}.</p>}
          {thread.data && !msgs.length && !typing.length && other && (
            <div className="grid h-full place-items-center text-center">
              <div className="flex flex-col items-center">
                <Avatar name={other.displayName} username={other.username} url={other.avatarUrl} size={64} />
                <p className="mt-3 font-semibold">{other.displayName}</p>
                <p className="text-sm text-muted">Say hello 👋</p>
              </div>
            </div>
          )}
          <MessageList conversationId={id} msgs={msgs} others={others} myId={me?.id} flash={scroll.flash} selected={menu?.m.id} actions={actions} />
          <TypingBubble people={typing} />
        </div>
        {scroll.below > 0 && (
          <button type="button" onClick={() => scroll.toEnd()} className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
            <ArrowDown size={14} /> {scroll.below} new
          </button>
        )}
      </div>

      <MessageComposer ref={composer} id={id} replyTo={replyTo} editing={editing} onReplyDone={() => setReplyTo(null)} onEditDone={() => setEditing(null)} />

      {dragging && (
        <div className="pointer-events-none absolute inset-2 grid place-items-center rounded-2xl border-2 border-dashed border-primary bg-primary-soft/80 text-sm font-semibold text-primary">Drop files to send</div>
      )}
      {menu && (
        <MessageMenu
          rect={menu.rect}
          mode={menu.mode}
          html={menu.html}
          mine={menu.m.sender?.id === me?.id}
          mineEmoji={myEmoji(menu.m)}
          onClose={() => setMenu(null)}
          onReact={(emoji) => react.mutate({ messageId: menu.m.id, emoji: emoji === myEmoji(menu.m) ? null : emoji })}
          onReply={() => reply(menu.m)}
          onCopy={menu.m.body ? () => copy(menu.m) : undefined}
          onUnsend={menu.m.sender?.id === me?.id ? () => setDeleting(menu.m) : undefined}
          onEdit={
            canEdit(menu.m, me?.id)
              ? () => {
                  setReplyTo(null);
                  setEditing(menu.m);
                }
              : undefined
          }
        />
      )}
      {!!reacted?.reactions?.length && (
        <ReactionsList m={reacted} people={people} myId={me?.id} onClose={() => setReactionsOf(null)} onRemove={() => react.mutate({ messageId: reacted.id, emoji: null })} />
      )}
      {viewer && <PhotoViewer conversationId={id} photos={viewer.photos.map((photo) => ({ photo }))} index={viewer.index} onClose={() => setViewer(null)} />}
      {library && <ChatLibrary conversationId={id} onClose={() => setLibrary(false)} onJump={(messageId) => void jump(messageId)} />}
      <DeleteMessage
        conversationId={id}
        message={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(m) => {
          if (replyTo?.id === m.id) setReplyTo(null);
          if (editing?.id === m.id) setEditing(null);
        }}
      />
    </div>
  );
}
