'use client';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { post } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import type { ArtworkDetail } from '@/lib/types';

/** Asks the owner in a chat to sell a digital original, or to name another price. */
export function AskToOwn({ art, forSale }: { art: ArtworkDetail; forSale: boolean }) {
  const router = useRouter();
  const requireLogin = useRequireLogin();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const ask = useMutation({
    mutationFn: () => post<{ conversationId: string }>(`/artworks/${art.id}/ownership-request`, { note: note.trim() || undefined }),
    onSuccess: (r) => router.push(`/messages/${r.conversationId}`),
  });
  return (
    <>
      <button className={`btn btn-soft mt-3 ${forSale ? 'btn-sm' : 'w-full'}`} onClick={() => requireLogin(() => setOpen(true))}>
        {forSale ? 'Ask about the price' : 'Ask to own it'}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Ask to own it">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            ask.mutate();
          }}
        >
          <p className="text-sm text-ink-2">
            Your request goes to {art.artist.displayName} as a message. They can name a price only you see. You pay on Tulio, and we hold the money until “{art.title}” is yours.
          </p>
          <Field label="Add a note (optional)" htmlFor="ask-note">
            <textarea id="ask-note" className="field" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why you like it, or what you would pay" />
          </Field>
          <ErrorBox error={ask.error} />
          <button className="btn btn-primary w-full" disabled={ask.isPending}>
            <Busy on={ask.isPending}>Send the request</Busy>
          </button>
        </form>
      </Modal>
    </>
  );
}
