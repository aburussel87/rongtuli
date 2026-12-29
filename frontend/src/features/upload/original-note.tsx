'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Check, Shield } from '@/components/icons';
import { fileSize } from '@/lib/file-size';
import { LOCKED_SIZE, pictureToSend, type SentPicture } from './shrink-picture';

/** Tells artists what happens to their picture, with the real numbers of the one they chose. */
export function OriginalNote({ file, asIs, locked }: { file: File | undefined; asIs: boolean; locked: boolean }) {
  const [sent, setSent] = useState<SentPicture | null>(null);
  useEffect(() => {
    let current = true;
    setSent(null);
    if (file) pictureToSend(file, asIs, locked ? LOCKED_SIZE : undefined).then((s) => current && setSent(s), () => {});
    return () => {
      current = false;
    };
  }, [file, asIs, locked]);
  const most = locked ? LOCKED_SIZE : 2000;
  const untouched = sent?.blob === file;
  const facts = [
    ...(locked ? ['The full-size original is locked on your device before it is stored. Only its owner’s key opens it, not even we can.'] : []),
    asIs ? `We get only the picture you prepared. Anything larger than ${most} px is made smaller on your device first.` : `Your browser makes a smaller copy, at most ${most} px. Only that copy can be seen by us and by visitors.`,
    'Hidden data, such as where the photo was taken, is removed.',
    'We never use your art to train AI, and you keep the copyright.',
    'Delete the artwork and its files are deleted too.',
  ];
  return (
    <section className="mt-4 rounded-2xl bg-good-soft/60 p-4 text-sm">
      <h2 className="flex items-center gap-2 font-bold">
        <Shield size={18} className="text-good" /> Your original stays with you
      </h2>
      {file && sent && (
        <p aria-live="polite" className="mt-2 rounded-xl bg-surface px-3 py-2">
          {untouched ? (
            <>Sent as it is: {fileSize(file.size)}</>
          ) : (
            <>
              Your file: <b>{fileSize(file.size)}</b>, stays on your device. {locked ? 'Visible copy' : 'Sent to us'}: <b>{sent.width} × {sent.height} px, {fileSize(sent.blob.size)}</b>
            </>
          )}
        </p>
      )}
      <ul className="mt-2 space-y-1 text-ink-2">
        {facts.map((f) => (
          <li key={f} className="flex gap-2">
            <Check size={16} className="mt-0.5 shrink-0 text-good" /> {f}
          </li>
        ))}
      </ul>
      <Link href="/legal/licensing" className="link mt-2 inline-block text-xs">
        How we treat your art
      </Link>
    </section>
  );
}
