'use client';
import { useRef, type Dispatch, type SetStateAction } from 'react';
import { Trash, Upload } from '@/components/icons';
import { IMAGE_ACCEPT, MAX_IMAGE_MB } from '@/lib/images';

const MAX_REFERENCES = 5;

export function ReferencePicker({ files, setFiles }: { files: File[]; setFiles: Dispatch<SetStateAction<File[]>> }) {
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <div>
      <p className="label">Reference images (up to {MAX_REFERENCES})</p>
      <div className="flex flex-wrap gap-3">
        {files.map((f, i) => (
          <div key={i} className="relative h-20 w-20 overflow-hidden rounded-2xl shadow-[var(--shadow-soft)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={URL.createObjectURL(f)} alt="" className="h-full w-full object-cover" />
            <button type="button" className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-[#b4233a]" aria-label="Remove" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}>
              <Trash size={14} />
            </button>
          </div>
        ))}
        {files.length < MAX_REFERENCES && (
          <button type="button" onClick={() => fileInput.current?.click()} className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-surface-2 text-xs font-semibold text-muted shadow-[var(--shadow-inset)]">
            <Upload size={18} /> Add
          </button>
        )}
      </div>
      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept={IMAGE_ACCEPT}
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []).filter((f) => f.size <= MAX_IMAGE_MB * 1024 * 1024);
          setFiles((x) => [...x, ...list].slice(0, MAX_REFERENCES));
          e.target.value = '';
        }}
      />
      <p className="hint">Only you and the artist can see these.</p>
    </div>
  );
}
