'use client';
import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';
import { api } from '@/lib/api';
import { IMAGE_ACCEPT } from '@/lib/images';
import { useToast } from '@/lib/toast';

export function ImageButton({ kind, label, onDone }: { kind: 'avatar' | 'banner'; label: string; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const up = useMutation({
    mutationFn: (f: File) => {
      const fd = new FormData();
      fd.append('file', f);
      return api(`/me/${kind}`, { method: 'POST', body: fd });
    },
    onSuccess: () => {
      toast('Image updated', { tone: 'good' });
      onDone();
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });
  return (
    <>
      <button type="button" className="btn btn-soft btn-sm" disabled={up.isPending} onClick={() => ref.current?.click()}>
        {up.isPending ? 'Uploading…' : label}
      </button>
      <input ref={ref} type="file" hidden accept={IMAGE_ACCEPT} onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) up.mutate(f);
        e.target.value = '';
      }} />
    </>
  );
}
