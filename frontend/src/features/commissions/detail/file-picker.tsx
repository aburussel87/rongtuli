'use client';
import { useRef } from 'react';
import { Upload } from '@/components/icons';
import { IMAGE_ACCEPT } from '@/lib/images';

export function FilePicker({ label, onPick, busy }: { label: string; onPick: (f: File) => void; busy: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => ref.current?.click()}>
        <Upload size={16} /> {busy ? 'Uploading…' : label}
      </button>
      <input
        ref={ref}
        type="file"
        hidden
        accept={IMAGE_ACCEPT}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = '';
        }}
      />
    </>
  );
}
