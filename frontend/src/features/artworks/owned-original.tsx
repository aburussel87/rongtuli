'use client';
import { useState } from 'react';
import { Eye } from '@/components/icons';
import { HandOver } from '@/features/ownership/hand-over';
import { OriginalTools } from '@/features/ownership/original-tools';
import { ShareOriginal } from '@/features/ownership/share-original';
import type { ArtworkDetail } from '@/lib/types';

/** On the artwork's page, for its owner: the locked original, showing it to others, and transferring it. */
export function OwnedOriginal({ art }: { art: ArtworkDetail }) {
  const [open, setOpen] = useState<null | 'transfer' | 'share'>(null);
  const close = () => setOpen(null);
  return (
    <OriginalTools id={art.id} title={art.title} className="mb-5">
      <button className="btn btn-ghost btn-sm" onClick={() => setOpen('share')}>
        <Eye size={16} /> Share
      </button>
      {art.isOwner && (
        <button className="btn btn-ghost btn-sm" onClick={() => setOpen('transfer')}>
          Transfer
        </button>
      )}
      {open === 'transfer' && <HandOver artwork={{ id: art.id, title: art.title }} onClose={close} />}
      {open === 'share' && <ShareOriginal art={art} onClose={close} />}
    </OriginalTools>
  );
}
