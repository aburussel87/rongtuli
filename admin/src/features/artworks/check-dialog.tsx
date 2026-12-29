'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { PersonLink } from '@/components/admin';
import { Picture } from '@/components/picture';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { post } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { AiAnswer } from './ai-answer';
import type { Art } from './types';

/** An artwork waiting for a check: all its pictures, what the AI says, and the two decisions. */
export function CheckDialog({ art, onClose }: { art: Art | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState('');
  const decide = useMutation({
    mutationFn: (approve: boolean) =>
      approve ? post(`/admin/artworks/${art!.id}/approve`, { pictures: art!.images.map((i) => i.id) }) : post(`/admin/artworks/${art!.id}/decline`, { note: note.trim() }),
    onSuccess: (_, approve) => {
      toast(approve ? 'Approved. It is public now, and the artist was told.' : 'Not approved. The artist was told why.', { tone: 'good' });
      onClose();
    },
    // Also after an error: someone else may have decided, or the artist changed it.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['artworks'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
  const { reset } = decide;
  useEffect(() => {
    setDeclining(false);
    setNote('');
    reset();
  }, [art?.id, reset]);

  if (!art) return null;
  return (
    <Modal open onClose={onClose} title={art.title} wide>
      <p className="text-sm text-muted">
        <PersonLink person={art.artist} /> · {art.medium}
        {art.submittedAt && ` · sent ${timeAgo(art.submittedAt)}`}
      </p>
      <p className="mt-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">The artist says this is {art.madeHow === 'BY_HAND' ? 'made by hand' : 'digital'} and not AI-generated. Look at every picture before you decide.</p>
      <AiAnswer key={art.id} art={art} />
      {art.reviewNote && (
        <p className="mt-2 break-words rounded-2xl bg-surface-2 px-4 py-3 text-sm">
          <b>Turned down before:</b> {art.reviewNote}
        </p>
      )}
      <ul className="mt-4 space-y-3">
        {art.images.map((i, at) => (
          <li key={i.id} className="relative overflow-hidden rounded-2xl bg-surface-2">
            <Picture src={i.url} alt="" width={i.width} height={i.height} className="mx-auto max-h-[70vh] w-full object-contain" />
            {art.images.length > 1 && <span className="pill absolute left-3 top-3 bg-white/90 text-night">{at === 0 ? 'Main picture' : `Supporting picture ${at}`}</span>}
          </li>
        ))}
      </ul>
      {art.description && <p className="mt-4 whitespace-pre-line break-words text-sm text-ink-2">{art.description}</p>}
      <form
        className="sticky -bottom-5 -mx-5 -mb-5 mt-5 space-y-3 border-t border-line bg-surface p-5 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6"
        onSubmit={(e) => {
          e.preventDefault();
          decide.mutate(false);
        }}
      >
        {declining && (
          <Field label="Why not? The artist sees this.">
            <textarea className="field" rows={2} required minLength={3} maxLength={1000} autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="It looks AI-generated. Send us your layers or sketches at support@tulio.bd, or mark it as AI-generated." />
          </Field>
        )}
        <ErrorBox error={decide.error} />
        <div className="flex justify-end gap-2">
          {declining ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setDeclining(false)}>
                Back
              </button>
              <button className="btn btn-danger" disabled={decide.isPending}>
                <Busy on={decide.isPending}>Don’t approve</Busy>
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-ghost text-bad" disabled={decide.isPending} onClick={() => setDeclining(true)}>
                Don’t approve
              </button>
              <button type="button" className="btn btn-primary" disabled={decide.isPending} onClick={() => decide.mutate(true)}>
                <Busy on={decide.isPending}>Approve</Busy>
              </button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}
