'use client';
import { useEffect, useMemo } from 'react';
import { Close, FileIcon } from '@/components/icons';

/** The photos and files about to be sent, each with a button to take it out. */
export function PickedFiles({ files, onRemove }: { files: File[]; onRemove: (index: number) => void }) {
  const urls = useMemo(() => files.map((f) => (/^image\/(jpeg|png|webp|gif|avif)$/.test(f.type) ? URL.createObjectURL(f) : null)), [files]);
  useEffect(() => () => urls.forEach((u) => u && URL.revokeObjectURL(u)), [urls]);
  if (!files.length) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {files.map((f, i) => (
        <li key={`${f.name}-${f.lastModified}-${i}`} className="relative">
          {urls[i] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={urls[i]} alt={f.name} className="h-16 w-16 rounded-xl object-cover" />
          ) : (
            <span className="flex h-16 w-40 items-center gap-2 rounded-xl bg-surface-2 px-3 text-xs font-semibold">
              <span className="shrink-0 text-primary">
                <FileIcon size={20} />
              </span>
              <span className="line-clamp-2 min-w-0 break-words">{f.name}</span>
            </span>
          )}
          <button type="button" onClick={() => onRemove(i)} aria-label={`Remove ${f.name}`} className="absolute -right-1.5 -top-1.5 rounded-full bg-ink p-1 text-white">
            <Close size={12} />
          </button>
        </li>
      ))}
    </ul>
  );
}
