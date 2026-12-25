'use client';
import { useEffect, useRef, useState } from 'react';
import { fileSize } from '@/lib/file-size';
import { IMAGE_ACCEPT, MAX_IMAGE_MB } from '@/lib/images';
import { SIZE } from './picture-settings';
import type { UploadState } from './use-upload-form';

/** The actual artwork that buyers of the digital download get. Asked for on purpose, never taken from the pictures. */
export function ArtworkFile({ upload }: { upload: UploadState }) {
  const { artworkFile, setArtworkFile, existing, files, form } = upload;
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
  const stored = existing.data?.hasDownloadFile;
  const small = side && Math.max(...side) <= SIZE.max;
  return (
    <div className="mt-3 rounded-2xl bg-surface p-3 text-sm">
      <p className="font-bold">The actual artwork</p>
      <p className="text-xs text-muted">The full-size file buyers get after paying. Visitors never see it. JPG, PNG or WebP up to {MAX_IMAGE_MB} MB.</p>
      <p aria-live="polite" className="mt-2 break-words">
        {artworkFile ? (
          <>
            <b>{artworkFile.name}</b> · {side && `${side[0]} × ${side[1]} px · `}
            {fileSize(artworkFile.size)}
          </>
        ) : stored ? (
          <span className="text-good">Added. Buyers get this file.</span>
        ) : (
          <span className="text-warn">Not added yet: needed before you can publish.</span>
        )}
      </p>
      {small && <p className="mt-1 text-xs text-warn">This file is small. Buyers expect the full-size artwork, so check that it isn’t a compressed copy.</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn btn-soft btn-sm" onClick={() => input.current?.click()}>
          {artworkFile || stored ? 'Replace file' : 'Add the artwork file'}
        </button>
        {!artworkFile && !stored && files[0] && !form.displayAsIs && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setArtworkFile(files[0])}>
            Use my first picture’s original
          </button>
        )}
      </div>
      <input ref={input} type="file" hidden aria-label="Artwork file" accept={IMAGE_ACCEPT} onChange={(e) => { if (e.target.files?.[0]) setArtworkFile(e.target.files[0]); e.target.value = ''; }} />
    </div>
  );
}
