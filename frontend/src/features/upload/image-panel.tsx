'use client';
import { Picture } from '@/components/picture';
import { useRef, useState } from 'react';
import { Trash, Upload } from '@/components/icons';
import { IMAGE_ACCEPT, MAX_IMAGE_MB, MAX_SUPPORTING } from '@/lib/images';
import { OriginalNote } from './original-note';
import { SupportingPictures } from './supporting-pictures';
import type { UploadState } from './use-upload-form';

/** One picture in the form, stored already or just chosen. The first one is the main picture. */
export interface FormPicture {
  key: string;
  src: string;
  width?: number;
  height?: number;
  /** Not on Tulio yet. */
  fresh: boolean;
  remove: () => void;
  /** Not there for new pictures next to stored ones: those get their place when they are saved. */
  makeMain?: () => void;
}

function picturesOf({ existingImages, files, previews, setFiles, removeExisting, makeStoredMain }: UploadState): FormPicture[] {
  return [
    ...existingImages.map((i) => ({ key: i.id, src: i.url, width: i.width, height: i.height, fresh: false, remove: () => void removeExisting(i.id), makeMain: () => void makeStoredMain(i.id) })),
    ...files.map((file, at) => ({
      key: previews[at],
      src: previews[at],
      fresh: true,
      remove: () => setFiles((f) => f.filter((x) => x !== file)),
      makeMain: existingImages.length ? undefined : () => setFiles((f) => [file, ...f.filter((x) => x !== file)]),
    })),
  ];
}

/** The main picture, the supporting ones, and what happens to them. */
export function ImagePanel({ upload }: { upload: UploadState }) {
  const { form, files, addFiles, changingImage } = upload;
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [main, ...supporting] = picturesOf(upload);
  const choose = () => fileInput.current?.click();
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
        className={`relative flex aspect-[4/5] max-h-[560px] w-full flex-col items-center justify-center rounded-[1.75rem] bg-surface-2 p-6 text-center shadow-[var(--shadow-inset)] transition ${dragging ? 'ring-2 ring-primary' : ''}`}
      >
        {main ? (
          <>
            <Picture key={main.key} src={main.src} alt="Main picture" width={main.width} height={main.height} className="max-h-full max-w-full rounded-2xl object-contain" />
            <span className="pill absolute left-4 top-4 bg-white/90 text-night">Main picture</span>
            <button type="button" onClick={main.remove} disabled={changingImage} className="absolute right-4 top-4 rounded-full bg-white/90 p-2 text-[#b4233a]" aria-label="Remove main picture">
              <Trash size={16} />
            </button>
          </>
        ) : (
          <>
            <Upload size={30} className="text-primary" />
            <p className="mt-3 font-bold">Add your main picture</p>
            <p className="mt-1 max-w-xs text-sm text-muted">
              JPG, PNG or WebP up to {MAX_IMAGE_MB} MB each. You can add up to {MAX_SUPPORTING} supporting pictures with it.
            </p>
            <button type="button" className="btn btn-soft btn-sm mt-4" onClick={choose}>
              Choose files
            </button>
          </>
        )}
        <input
          ref={fileInput}
          type="file"
          aria-label="Pictures"
          accept={IMAGE_ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            // The same file can be chosen again after it was removed.
            e.target.value = '';
          }}
        />
      </div>
      <SupportingPictures pictures={supporting} ready={!!main} busy={changingImage} onAdd={choose} />
      <OriginalNote file={files[0]} asIs={form.displayAsIs} locked={upload.locked} />
    </div>
  );
}
