'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorBox } from '@/components/ui';
import { post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { addMessageToCache } from '@/lib/chat-cache';
import type { Message } from '@/lib/types';
import { useTypingSignal } from './use-typing-signal';

export function MessageComposer({ id }: { id: string }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const { noteTyping, stopTyping } = useTypingSignal(id);
  const send = useMutation({
    mutationFn: () => post<Message>(`/conversations/${id}/messages`, { body }),
    onMutate: stopTyping,
    onSuccess: (message) => {
      setBody('');
      // Shown at once; the socket echo of the same message is ignored (same ID).
      addMessageToCache(qc, id, message, me?.id);
    },
  });

  return (
    <>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim()) send.mutate();
        }}
      >
        <textarea
          className="field min-h-11 min-w-0 flex-1 resize-none"
          rows={1}
          maxLength={2000}
          placeholder="Write a message…"
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            noteTyping(e.target.value);
          }}
          onBlur={stopTyping}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (body.trim()) send.mutate();
            }
          }}
          aria-label="Message"
        />
        <button className="btn btn-primary" disabled={send.isPending || !body.trim()}>
          Send
        </button>
      </form>
      <ErrorBox error={send.error} />
    </>
  );
}
