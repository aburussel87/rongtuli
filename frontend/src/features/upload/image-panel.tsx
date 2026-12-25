'use client';
import { Picture } from '@/components/picture';
import { useRef, useState } from 'react';
import { Trash, Upload } from '@/components/icons';
import { IMAGE_ACCEPT, MAX_IMAGE_MB } from '@/lib/images';
import type { UploadState } from './use-upload-form';

/** Drop zone, thumbnails, and the private full-size file for digital downloads. */
export function ImagePanel({ upload }: { upload: UploadState }) {
  const { editId, existing, existingImages, form, setFiles, previews, addFiles, removeExisting, uploadDownloadFile } = upload;
  const fileInput = useRef<HTMLInputElement>(null);
  const downloadInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <div className="min-w-0">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`flex aspect-[4/5] max-h-[560px] w-full flex-col items-center justify-center rounded-[1.75rem] bg-surface-2 p-6 text-center shadow-[var(--shadow-inset)] transition ${dragging ? 'ring-2 ring-primary' : ''}`}
      >
        {previews[0] || existingImages[0] ? (
          <Picture key={existingImages[0]?.url ?? previews[0]} src={existingImages[0]?.url ?? previews[0]} alt="" width={existingImages[0]?.width} height={existingImages[0]?.height} className="max-h-full max-w-full rounded-2xl object-contain" />
        ) : (
          <>
            <Upload size={30} className="text-primary" />
            <p className="mt-3 font-bold">Drag images here</p>
            <p className="mt-1 max-w-xs text-sm text-muted">JPG, PNG or WebP up to {MAX_IMAGE_MB} MB each. Add detail shots and a photo of the piece in a room.</p>
          </>
        )}
        <button type="button" className="btn btn-soft btn-sm mt-4" onClick={() => fileInput.current?.click()}>
          Choose files
        </button>
        <input ref={fileInput} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        {existingImages.map((img, i) => (
          <div key={img.id} className="group relative h-20 w-20 overflow-hidden rounded-2xl shadow-[var(--shadow-soft)]">
            <Picture src={img.url} alt="" className="h-full w-full object-cover" />
            {i === 0 && <span className="pill absolute bottom-1 left-1 h-5 bg-white/90 px-2 text-[10px] text-night">Cover</span>}
            <button type="button" onClick={() => removeExisting(img.id)} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-[#b4233a]" aria-label="Remove image">
              <Trash size={14} />
            </button>
          </div>
        ))}
        {previews.map((src, i) => (
          <div key={src} className="relative h-20 w-20 overflow-hidden rounded-2xl ring-2 ring-primary/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-[#b4233a]" aria-label="Remove image">
              <Trash size={14} />
            </button>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        Your full photo is kept private. Visitors see a copy in the size and with the watermark you choose. Hidden data such as the place it was taken is removed.
      </p>
      {editId && form.digital.on && (
        <div className="mt-4 rounded-2xl bg-surface p-4 text-sm shadow-[var(--shadow-soft)]">
          <p className="font-bold">Full-size download file</p>
          <p className="text-muted">{existing.data?.hasDownloadFile ? 'Uploaded. Buyers get this file after paying.' : 'Not uploaded yet: needed before you can publish.'}</p>
          <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => downloadInput.current?.click()}>
            {existing.data?.hasDownloadFile ? 'Replace file' : 'Upload file'}
          </button>
          <input ref={downloadInput} type="file" hidden accept={IMAGE_ACCEPT} onChange={(e) => e.target.files?.[0] && uploadDownloadFile(e.target.files[0])} />
        </div>
      )}
    </div>
  );
}
