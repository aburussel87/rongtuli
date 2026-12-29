'use client';
import { useEffect, useRef, useState } from 'react';
import { Upload } from '@/components/icons';
import { fileSize } from '@/lib/file-size';
import { IMAGE_ACCEPT, IMAGE_TYPES, MAX_IMAGE_MB } from '@/lib/images';
import { useToast } from '@/lib/toast';

/** One picture, shown before it is sent. */
export function ImageField({ label, file, onPick, disabled }: { label: string; file: File | null; onPick: (f: File) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  const pick = (f?: File) => {
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) return toast('Choose a JPG, PNG or WebP picture', { tone: 'bad' });
    if (f.size > MAX_IMAGE_MB * 1024 * 1024) return toast(`That picture is larger than ${MAX_IMAGE_MB} MB`, { tone: 'bad' });
    onPick(f);
  };
  return (
    <div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="grid min-h-40 w-full place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-surface-2 p-3 text-center text-sm transition hover:border-primary"
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="The chosen picture" className="max-h-56 rounded-xl object-contain" />
        ) : (
          <span>
            <Upload size={22} className="mx-auto mb-2 text-primary" />
            <b>{label}</b>
            <span className="mt-1 block text-xs text-muted">JPG, PNG or WebP up to {MAX_IMAGE_MB} MB</span>
          </span>
        )}
      </button>
      {file && (
        <p className="mt-2 break-words text-xs text-muted">
          {file.name} · {fileSize(file.size)} · tap to change it
        </p>
      )}
      <input
        ref={input}
        type="file"
        hidden
        aria-label={label}
        accept={IMAGE_ACCEPT}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
