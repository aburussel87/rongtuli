'use client';
import { useEffect, useState } from 'react';
import { Check } from '@/components/icons';
import { Picture } from '@/components/picture';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { artworkKeyFile } from '@/features/keys/words';
import { WrittenKeyCard } from '@/features/keys/written-key-card';
import { fileSize } from '@/lib/file-size';
import { useAccept, type OpenedOffer } from './use-transfer';

const CHECKED = ['This is exactly the file the artist locked', 'Every change of owner so far is signed', 'Only this device opened it'];

/** Buyer: the original next to the picture on the page, then the new key. */
export function AcceptOffer({ offer, visible, onClose, onProblem }: { offer: OpenedOffer; visible: string | null; onClose: () => void; onProblem: () => void }) {
  const accept = useAccept();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const made = URL.createObjectURL(offer.file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [offer.file]);
  const title = offer.t.artwork.title;
  if (accept.data)
    return (
      <Modal open onClose={onClose} title={`“${title}” is yours`}>
        <p className="mb-3 text-sm text-ink-2">
          This is your new key. The seller’s key no longer works. Tulio keeps only a fingerprint of it, so <b>we can’t send it again</b>.
        </p>
        <WrittenKeyCard value={accept.data} {...artworkKeyFile(title)} done="Continue" onDone={onClose} />
      </Modal>
    );
  return (
    <Modal open onClose={onClose} title="Is this what you bought?" wide>
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'The copy on Tulio', src: visible, own: false },
          { label: 'The original', src: url, own: true },
        ].map((p) => (
          <figure key={p.label} className="min-w-0">
            <div className="grid h-48 place-items-center overflow-hidden rounded-2xl bg-surface-2 sm:h-72">
              {p.src && !p.own && <Picture src={p.src} alt={`${title}, as shown on Tulio`} className="h-full w-full object-contain" />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.src && p.own && <img src={p.src} alt={`${title}, the original`} className="h-full w-full object-contain" />}
            </div>
            <figcaption className="mt-1.5 text-center text-xs font-semibold text-muted">{p.label}</figcaption>
          </figure>
        ))}
      </div>
      <p className="mt-3 break-words text-sm">
        <b>{offer.facts.name}</b> · {fileSize(offer.facts.size)}
      </p>
      <ul className="mt-2 space-y-1 text-sm text-ink-2">
        {CHECKED.map((c) => (
          <li key={c} className="flex items-start gap-2">
            <Check size={16} className="mt-0.5 shrink-0 text-good" /> {c}
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <ErrorBox error={accept.error} />
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
        <button className="btn btn-primary sm:flex-1" disabled={accept.isPending} onClick={() => accept.mutate(offer)}>
          <Busy on={accept.isPending}>Yes, become the owner</Busy>
        </button>
        <button className="btn btn-ghost sm:flex-1" disabled={accept.isPending} onClick={onProblem}>
          No, something is wrong
        </button>
      </div>
    </Modal>
  );
}
