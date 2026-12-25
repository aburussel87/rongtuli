'use client';
import { useState } from 'react';
import { Modal } from '@/components/ui';
import type { PictureSettings } from './picture-settings';
import { usePicturePreview, type PreviewSource } from './use-picture-preview';

const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** What visitors will get with the chosen settings, before anything is published. */
export function PicturePreview({ source, settings, paid }: { source: PreviewSource; settings: PictureSettings; paid: boolean }) {
  const { preview, busy, error } = usePicturePreview(source, settings, paid);
  const [px, setPx] = useState('');
  const [open, setOpen] = useState(false);
  if (!source) return <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">Add a picture to see exactly what visitors will see.</p>;
  return (
    <figure className="rounded-2xl bg-surface-2 p-3">
      <button type="button" disabled={!preview} onClick={() => setOpen(true)} aria-label="See it larger" className="grid min-h-40 w-full cursor-zoom-in place-items-center overflow-hidden rounded-xl">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.url} alt="What visitors will see" onLoad={(e) => setPx(`${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight} px`)} className={`max-h-80 max-w-full rounded-xl transition-opacity ${busy ? 'opacity-50' : ''}`} />
        ) : (
          <span className="text-sm text-muted">{busy ? 'Making the preview…' : 'No preview'}</span>
        )}
      </button>
      <figcaption aria-live="polite" className="mt-2 text-center text-xs text-muted">
        {error ? <span className="text-bad">{error}</span> : preview && (busy ? 'Updating…' : `What visitors get: ${px} · ${fileSize(preview.bytes)}. Tap to see it larger.`)}
      </figcaption>
      <Modal open={open && !!preview} onClose={() => setOpen(false)} title="What visitors will see" wide>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview && <img src={preview.url} alt="" className="mx-auto max-w-full rounded-xl" />}
      </Modal>
    </figure>
  );
}
