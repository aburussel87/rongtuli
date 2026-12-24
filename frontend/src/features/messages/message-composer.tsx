'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Attach, Close, SendIcon } from '@/components/icons';
import { Busy, ErrorBox } from '@/components/ui';
import { post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { addMessageToCache } from '@/lib/chat-cache';
import { MAX_FILE_MB, MAX_FILES, messagePreview } from '@/lib/chat-message';
import { useToast } from '@/lib/toast';
import type { Message } from '@/lib/types';
import { useTypingSignal } from '@/lib/use-typing-signal';
import { PickedFiles } from './picked-files';

export function MessageComposer({ id, replyTo, onReplyDone }: { id: string; replyTo: Message | null; onReplyDone: () => void }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const { noteTyping, stopTyping } = useTypingSignal('conversationId', id);

  useEffect(() => {
    if (replyTo) text.current?.focus();
  }, [replyTo]);

  const send = useMutation({
    mutationFn: () => {
      const fields = { ...(body.trim() ? { body } : {}), ...(replyTo ? { replyToId: replyTo.id } : {}) };
      if (!files.length) return post<Message>(`/conversations/${id}/messages`, fields);
      const form = new FormData();
      for (const [k, v] of Object.entries(fields)) form.append(k, v);
      for (const f of files) form.append('files', f);
      return post<Message>(`/conversations/${id}/messages`, form);
    },
    onMutate: stopTyping,
    onSuccess: (message) => {
      setBody('');
      setFiles([]);
      onReplyDone();
      // Shown at once; the socket echo of the same message is ignored (same ID).
      addMessageToCache(qc, id, message, me?.id);
    },
  });
  const canSend = !send.isPending && (!!body.trim() || files.length > 0);
  const submit = () => canSend && send.mutate();

  const add = (picked: File[]) => {
    const tooBig = picked.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
    if (tooBig) toast(`“${tooBig.name}” is larger than ${MAX_FILE_MB} MB`, { tone: 'bad' });
    const next = [...files, ...picked.filter((f) => f.size <= MAX_FILE_MB * 1024 * 1024)];
    if (next.length > MAX_FILES) toast(`You can send ${MAX_FILES} files at a time`, { tone: 'bad' });
    setFiles(next.slice(0, MAX_FILES));
  };

  return (
    <>
      {replyTo && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl border-l-4 border-primary bg-surface-2 px-3 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Replying to {replyTo.sender?.id === me?.id ? 'yourself' : (replyTo.sender?.displayName ?? 'a message')}</p>
            <p className="truncate text-muted">{messagePreview(replyTo)}</p>
          </div>
          <button type="button" onClick={onReplyDone} aria-label="Cancel reply" className="shrink-0 rounded-full p-1.5 text-muted hover:bg-surface">
            <Close size={16} />
          </button>
        </div>
      )}
      <PickedFiles files={files} onRemove={(i) => setFiles(files.filter((_, n) => n !== i))} />
      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <button type="button" className="shrink-0 rounded-full p-2.5 text-primary hover:bg-surface-2" aria-label="Add photos or files" disabled={send.isPending} onClick={() => picker.current?.click()}>
          <Attach size={22} />
        </button>
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          onChange={(e) => {
            add([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        <textarea
          ref={text}
          className="field min-h-11 min-w-0 flex-1 resize-none"
          rows={1}
          maxLength={2000}
          placeholder="Message…"
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            noteTyping(e.target.value);
          }}
          onPaste={(e) => {
            // A copied picture. Text copied from a document can carry one too, so text wins.
            const pasted = [...e.clipboardData.files];
            if (!pasted.length || e.clipboardData.getData('text/plain')) return;
            e.preventDefault();
            add(pasted);
          }}
          onBlur={stopTyping}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && replyTo) onReplyDone();
            // While an input method is composing (Bangla, Chinese…), Enter picks the word.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          aria-label="Message"
        />
        {/* A round arrow on phones, so the message box keeps the room. */}
        <button className="btn btn-primary shrink-0 max-sm:w-11 max-sm:px-0" disabled={!canSend} aria-label="Send">
          <Busy on={send.isPending && files.length > 0} label={<span className="max-sm:hidden">Sending…</span>}>
            <SendIcon size={20} className="sm:hidden" />
            <span className="max-sm:hidden">Send</span>
          </Busy>
        </button>
      </form>
      <ErrorBox error={send.error} />
    </>
  );
}
