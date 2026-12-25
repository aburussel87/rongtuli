'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Attach, Check, Close, PaperPlane, Pencil, Reply } from '@/components/icons';
import { patch } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { setEditedInCache } from '@/lib/chat-cache';
import { MAX_FILE_MB, MAX_FILES, messagePreview } from '@/lib/chat-message';
import { useToast } from '@/lib/toast';
import type { Message } from '@/lib/types';
import { useTypingSignal } from '@/lib/use-typing-signal';
import { OffPlatformWarning } from '@/features/protect/off-platform-warning';
import { PickedFiles } from './picked-files';
import { draftMessage, sendMessage } from './send-message';

export interface ComposerHandle {
  addFiles: (files: File[]) => void;
  focus: () => void;
}

/** What the message box is for right now, above it: "Replying to Mira", "Editing message". */
function Context({ icon, title, text, tone, onCancel, cancelLabel }: { icon: ReactNode; title: string; text: string; tone: string; onCancel: () => void; cancelLabel: string }) {
  return (
    <div className={`mb-2 flex items-start gap-2 rounded-xl px-3 py-2 ${tone}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold">{title}</p>
        <p className="truncate text-xs text-muted">{text}</p>
      </div>
      <button type="button" className="-m-1 rounded-full p-1.5 text-muted hover:bg-line" onClick={onCancel} aria-label={cancelLabel}>
        <Close size={16} />
      </button>
    </div>
  );
}

/** The message box. Give it a `key` per chat: each keeps its own draft for as long as the tab is open. */
export function MessageComposer({ ref, id, replyTo, editing, onReplyDone, onEditDone }: {
  ref: Ref<ComposerHandle>;
  id: string;
  replyTo: Message | null;
  /** My message being edited: its text is in the box, and sending saves the change. */
  editing: Message | null;
  onReplyDone: () => void;
  onEditDone: () => void;
}) {
  const { me } = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const draftKey = `chat-draft:${id}`;
  const [text, setText] = useState(() => sessionStorage.getItem(draftKey) ?? '');
  const [files, setFiles] = useState<File[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { noteTyping, stopTyping } = useTypingSignal('conversationId', id);
  /** The draft waits here while a message is being edited, and comes back afterwards. */
  const stash = useRef<string | null>(null);
  const canSend = !!me && (!!text.trim() || (!editing && files.length > 0));

  useEffect(() => {
    if (editing) return;
    if (text) sessionStorage.setItem(draftKey, text);
    else sessionStorage.removeItem(draftKey);
  }, [text, draftKey, editing]);

  const caretToEnd = useRef(false);
  useEffect(() => {
    if (!editing) return;
    stash.current ??= input.current?.value ?? '';
    caretToEnd.current = true;
    setText(editing.body);
    input.current?.focus();
  }, [editing]);
  const stopEditing = () => {
    setText(stash.current ?? '');
    stash.current = null;
    onEditDone();
  };

  // Grows with the text, up to about six lines.
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 160)}px`;
    if (caretToEnd.current) el.setSelectionRange(text.length, text.length);
    caretToEnd.current = false;
  }, [text]);

  const addFiles = (picked: File[]) => {
    if (editing) return;
    const tooBig = picked.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
    if (tooBig) toast(`“${tooBig.name}” is larger than ${MAX_FILE_MB} MB`, { tone: 'bad' });
    const all = [...files, ...picked.filter((f) => f.size <= MAX_FILE_MB * 1024 * 1024)];
    if (all.length > MAX_FILES) toast(`You can send ${MAX_FILES} files at a time`, { tone: 'bad' });
    setFiles(all.slice(0, MAX_FILES));
  };
  useImperativeHandle(ref, () => ({ addFiles, focus: () => input.current?.focus() }));

  const saveEdit = async (m: Message) => {
    const body = text.trim();
    stopEditing();
    if (body === m.body) return;
    const at = { conversationId: id, messageId: m.id };
    setEditedInCache(qc, { ...at, body, editedAt: new Date().toISOString() });
    try {
      const saved = await patch<Message>(`/conversations/${id}/messages/${m.id}`, { body });
      setEditedInCache(qc, { ...at, body: saved.body, editedAt: saved.editedAt ?? null });
    } catch (e) {
      setEditedInCache(qc, { ...at, body: m.body, editedAt: m.editedAt ?? null });
      toast((e as Error).message, { tone: 'bad' });
    }
  };

  const submit = () => {
    if (!canSend || !me) return;
    stopTyping();
    input.current?.focus();
    if (editing) return void saveEdit(editing);
    const quote = replyTo && { id: replyTo.id, sender: replyTo.sender && { id: replyTo.sender.id, displayName: replyTo.sender.displayName }, preview: messagePreview(replyTo).slice(0, 140) };
    const m = draftMessage(me, text.trim(), files, quote);
    setText('');
    setFiles([]);
    onReplyDone();
    sendMessage(qc, id, m).catch((e: Error) => toast(e.message, { tone: 'bad' }));
  };

  return (
    <form
      className="shrink-0 border-t border-line bg-surface px-2 py-2 sm:px-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {editing ? (
        <Context icon={<Pencil size={16} className="text-warn" />} tone="bg-warn-soft" title="Editing message" text={messagePreview(editing)} onCancel={stopEditing} cancelLabel="Cancel editing" />
      ) : (
        replyTo && (
          <Context
            icon={<Reply size={16} className="text-primary" />}
            tone="bg-surface-2"
            title={`Replying to ${replyTo.sender?.id === me?.id ? 'yourself' : (replyTo.sender?.displayName ?? 'a message')}`}
            text={messagePreview(replyTo)}
            onCancel={onReplyDone}
            cancelLabel="Cancel reply"
          />
        )
      )}
      {!editing && <PickedFiles files={files} onRemove={(i) => setFiles(files.filter((_, n) => n !== i))} />}
      <OffPlatformWarning text={text} className="mb-2" />
      <div className="flex items-end gap-1.5">
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 disabled:opacity-40" disabled={!!editing} onClick={() => picker.current?.click()} aria-label="Add photos or files" title="Add photos or files">
          <Attach size={21} />
        </button>
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          onChange={(e) => {
            addFiles([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        {/* 16px on touch screens: iOS zooms the page into anything smaller. */}
        <textarea
          ref={input}
          rows={1}
          value={text}
          maxLength={4000}
          placeholder="Message…"
          aria-label="Message"
          className="max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-2xl border border-line bg-page px-4 py-2.5 text-sm outline-none transition-colors focus:border-primary focus:bg-surface pointer-coarse:text-base"
          onChange={(e) => {
            setText(e.target.value);
            noteTyping(e.target.value);
          }}
          onBlur={stopTyping}
          onPaste={(e) => {
            // A copied picture. Text copied from a document can carry one too, so text wins.
            const pasted = [...e.clipboardData.files];
            if (!pasted.length || e.clipboardData.getData('text/plain')) return;
            e.preventDefault();
            addFiles(pasted);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && (editing || replyTo)) {
              e.preventDefault();
              if (editing) stopEditing();
              else onReplyDone();
            }
            // While an input method is composing (Bangla…), Enter picks the word. On a phone it starts a new line.
            const touch = window.matchMedia('(pointer: coarse)').matches;
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !touch) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-white transition hover:brightness-110 disabled:opacity-40"
          disabled={!canSend}
          // Keeps the keyboard open on phones.
          onPointerDown={(e) => e.preventDefault()}
          aria-label={editing ? 'Save changes' : 'Send'}
        >
          {editing ? <Check size={20} /> : <PaperPlane size={20} />}
        </button>
      </div>
    </form>
  );
}
