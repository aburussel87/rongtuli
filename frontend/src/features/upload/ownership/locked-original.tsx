'use client';
import { useEffect, useRef, useState } from 'react';
import { Lock } from '@/components/icons';
import { fileSize } from '@/lib/file-size';
import { IMAGE_ACCEPT, MAX_IMAGE_MB } from '@/lib/images';
import type { UploadState } from '../use-upload-form';

/** The full-size file of digital work. Asked for on purpose, never taken from the pictures. */
export function LockedOriginal({ upload }: { upload: UploadState }) {
  const { artworkFile, setArtworkFile, setExplaining, existing, files, form } = upload;
  const input = useRef<HTMLInputElement>(null);
  const [side, setSide] = useState<[number, number] | null>(null);
  useEffect(() => {
    let current = true;
    setSide(null);
    if (artworkFile)
      createImageBitmap(artworkFile).then((i) => {
        if (current) setSide([i.width, i.height]);
        i.close();
      }, () => {});
    return () => {
      current = false;
    };
  }, [artworkFile]);
  const stored = !!existing.data?.original;
  const small = side && Math.max(...side) <= 1200;
  return (
    <section className="rounded-2xl bg-surface p-4 text-sm shadow-[var(--shadow-soft)]">
      <h2 className="flex items-center gap-2 font-bold">
        <Lock size={18} className="text-primary" /> Your original, locked
      </h2>
      <p className="mt-1 text-xs text-muted">
        The full-size file. It is locked on your device before we store it, and only its owner’s key opens it. JPG, PNG or WebP up to {MAX_IMAGE_MB} MB.{' '}
        <button type="button" className="link" onClick={() => setExplaining(true)}>
          How it works
        </button>
      </p>
      <p aria-live="polite" className="mt-2 break-words">
        {artworkFile ? (
          <>
            <b>{artworkFile.name}</b> · {side && `${side[0]} × ${side[1]} px · `}
            {fileSize(artworkFile.size)}
          </>
        ) : stored ? (
          <span className="text-good">Stored and locked.</span>
        ) : (
          <span className="text-warn">Not added yet: needed before you can publish.</span>
        )}
      </p>
      {small && <p className="mt-1 text-xs text-warn">This file is small. The new owner gets exactly this file, so check that it isn’t a compressed copy.</p>}
      {artworkFile && stored && <p className="mt-1 text-xs text-warn">It takes the place of the stored original and gets a new key. The old key stops working.</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn btn-soft btn-sm" onClick={() => input.current?.click()}>
          {artworkFile || stored ? 'Replace file' : 'Add the original file'}
        </button>
        {!artworkFile && !stored && files[0] && !form.displayAsIs && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setArtworkFile(files[0])}>
            Use my first picture
          </button>
        )}
      </div>
      <input ref={input} type="file" hidden aria-label="Original file" accept={IMAGE_ACCEPT} onChange={(e) => { if (e.target.files?.[0]) setArtworkFile(e.target.files[0]); e.target.value = ''; }} />
    </section>
  );
}
