'use client';
import { useRef } from 'react';
import { Upload } from '@/components/icons';
import { IMAGE_ACCEPT } from '@/lib/images';
import { Busy } from '@/components/ui';

export function FilePicker({ label, onPick, busy, disabled }: { label: string; onPick: (f: File) => void; busy: boolean; disabled: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="btn btn-primary" disabled={disabled} onClick={() => ref.current?.click()}>
        <Busy on={busy} label="Uploading…">
          <Upload size={16} /> {label}
        </Busy>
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
