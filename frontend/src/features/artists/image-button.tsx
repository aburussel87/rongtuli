'use client';
import { useRef, useState } from 'react';
import { Modal } from '@/components/ui';
import { IMAGE_ACCEPT, MAX_IMAGE_MB } from '@/lib/images';
import { useToast } from '@/lib/toast';
import { PhotoEditor } from './photo-editor';

/** Picks a profile photo or banner and opens it in the editor. */
export function ImageButton({ kind, label, onDone }: { kind: 'avatar' | 'banner'; label: string; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const close = () => setFile(null);
  return (
    <>
      <button type="button" className="btn btn-soft btn-sm" onClick={() => ref.current?.click()}>
        {label}
      </button>
      <input
        ref={ref}
        type="file"
        hidden
        accept={IMAGE_ACCEPT}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked && picked.size > MAX_IMAGE_MB * 1024 * 1024) toast(`Choose a photo under ${MAX_IMAGE_MB} MB`, { tone: 'bad' });
          else if (picked) setFile(picked);
          e.target.value = '';
        }}
      />
      <Modal open={!!file} onClose={close} title={kind === 'avatar' ? 'Adjust photo' : 'Adjust banner'} wide={kind === 'banner'}>
        {file && <PhotoEditor kind={kind} file={file} onClose={close} onSaved={onDone} />}
      </Modal>
    </>
  );
}
