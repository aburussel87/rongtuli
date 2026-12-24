'use client';
import { useEffect, useState } from 'react';
import { Close, FileIcon } from '@/components/icons';
import { fileSize } from '@/lib/chat-message';

function PickedFile({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)) return;
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <li className={`relative flex h-16 items-center gap-2 overflow-hidden rounded-xl border border-line bg-surface ${url ? 'w-16' : 'max-w-48 pl-3 pr-7'}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={file.name} className="size-full object-cover" />
      ) : (
        <>
          <FileIcon size={18} className="shrink-0 text-muted" />
          <span className="min-w-0">
            <span className="block truncate text-xs font-medium">{file.name}</span>
            <span className="block text-[10px] text-muted">{fileSize(file.size)}</span>
          </span>
        </>
      )}
      <button type="button" onClick={onRemove} aria-label={`Remove ${file.name}`} className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-ink/70 text-white after:absolute after:-inset-2">
        <Close size={12} />
      </button>
    </li>
  );
}

const ids = new WeakMap<File, number>();
let next = 0;
/** The same file can be picked twice, so its name isn't enough to tell them apart. */
const keyOf = (f: File) => ids.get(f) ?? (ids.set(f, ++next), next);

/** The photos and files about to be sent, each with a button to take it out. */
export function PickedFiles({ files, onRemove }: { files: File[]; onRemove: (index: number) => void }) {
  if (!files.length) return null;
  return (
    <ul className="mb-2 flex flex-wrap gap-2 px-1">
      {files.map((f, i) => (
        <PickedFile key={keyOf(f)} file={f} onRemove={() => onRemove(i)} />
      ))}
    </ul>
  );
}
