'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Attach, Close } from '@/components/icons';
import { Busy, ErrorBox } from '@/components/ui';
import { api } from '@/lib/api';
import { MAX_FILE_MB } from '@/lib/chat-message';
import { useToast } from '@/lib/toast';
import type { Dispute } from './types';

const MAX_FILES = 5;

export function EvidenceForm({ id }: { id: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const picker = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const send = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append('body', body);
      files.forEach((f) => form.append('files', f));
      return api<Dispute>(`/disputes/${id}/evidence`, { method: 'POST', body: form });
    },
    onSuccess: (d) => {
      qc.setQueryData(['dispute', id], d);
      setBody('');
      setFiles([]);
      toast('Added to the case', { tone: 'good' });
    },
  });
  const add = (picked: File[]) => {
    const tooBig = picked.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
    if (tooBig) toast(`“${tooBig.name}” is larger than ${MAX_FILE_MB} MB`, { tone: 'bad' });
    const all = [...files, ...picked.filter((f) => f !== tooBig && f.size <= MAX_FILE_MB * 1024 * 1024)];
    if (all.length > MAX_FILES) toast(`Up to ${MAX_FILES} files at a time`, { tone: 'bad' });
    setFiles(all.slice(0, MAX_FILES));
  };
  return (
    <form
      className="mt-5 space-y-3 border-t border-line pt-5"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <label className="label" htmlFor="evidence">
        Add your evidence
      </label>
      <textarea id="evidence" className="field" rows={3} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What it shows: work in progress, proof of delivery, photos of the problem…" />
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="chip max-w-full gap-2">
              <span className="truncate">{f.name}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, n) => n !== i))}>
                <Close size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ErrorBox error={send.error} />
      <div className="flex flex-wrap justify-between gap-2">
        <button type="button" className="btn btn-soft" onClick={() => picker.current?.click()}>
          <Attach size={18} /> Photos or files
        </button>
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          onChange={(e) => {
            add([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        <button className="btn btn-primary" disabled={send.isPending || (!body.trim() && !files.length)}>
          <Busy on={send.isPending}>Add to the case</Busy>
        </button>
      </div>
    </form>
  );
}
