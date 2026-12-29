'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Busy, Modal } from '@/components/ui';
import { del, post } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { ArtworkDetail } from '@/lib/types';
import { artState, canPromote, publishedText } from './art-state';

export function OwnerTools({ art }: { art: ArtworkDetail }) {
  const qc = useQueryClient();
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const hidden = art.status === 'PUBLISHED' && !!art.hiddenByPlan;
  const draft = art.status === 'DRAFT';
  const toggle = useMutation({
    mutationFn: () => post<ArtworkDetail>(`/artworks/${art.id}/${draft ? 'publish' : 'unpublish'}`),
    onSuccess: (now) => {
      toast(draft ? publishedText(now.status) : 'Moved to drafts', { tone: 'good' });
      return qc.invalidateQueries({ queryKey: ['artwork', art.slug] });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });
  const remove = useMutation({
    mutationFn: () => del(`/artworks/${art.id}`),
    onSuccess: () => {
      toast('Artwork deleted', { tone: 'good' });
      router.push('/studio/artworks');
    },
  });
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl bg-primary-soft/60 p-3">
      <span className="mr-auto text-sm font-semibold text-ink-2">
        This is your work{art.status !== 'PUBLISHED' && ` · ${artState(art).who}`}
        {art.reviewNote && <span className="block break-words font-normal text-bad">{art.reviewNote}</span>}
        {hidden && <span className="block text-bad">Hidden: free plan. Only you can see it.</span>}
      </span>
      {hidden && (
        <Link href="/studio/plan" className="btn btn-primary btn-sm">
          Pay to show it
        </Link>
      )}
      {canPromote(art) && (
        <Link href={`/studio/promote?artwork=${art.id}`} className="btn btn-primary btn-sm">
          Promote
        </Link>
      )}
      <Link href={`/upload?edit=${art.id}`} className="btn btn-soft btn-sm">
        Edit
      </Link>
      {art.status !== 'REMOVED' && (
        <button className="btn btn-soft btn-sm" onClick={() => toggle.mutate()} disabled={toggle.isPending}>
          <Busy on={toggle.isPending}>
            {draft ? 'Publish' : art.status === 'PENDING' ? 'Take back' : 'Unpublish'}
          </Busy>
        </button>
      )}
      <button className="btn btn-ghost btn-sm text-bad" onClick={() => setConfirm(true)}>
        Delete
      </button>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Delete this artwork?">
        <p className="text-sm text-ink-2">It disappears from your profile and Explore. Past orders keep their records.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
            Keep it
          </button>
          <button className="btn btn-danger" onClick={() => remove.mutate()} disabled={remove.isPending}>
            <Busy on={remove.isPending}>
              Delete
            </Busy>
          </button>
        </div>
      </Modal>
    </div>
  );
}
