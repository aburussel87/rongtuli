'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Busy, ErrorBox, Field } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { api } from '@/lib/api';
import { IMAGE_ACCEPT } from '@/lib/images';
import type { Pricing } from '@/lib/pricing';
import { useToast } from '@/lib/toast';
import { DaysPicker } from './days-picker';
import type { Promotion } from './types';

const BLANK = { company: '', headline: '', body: '', linkUrl: 'https://' };

/** An ad for a company, such as an art supplier. It links outside Tulio, so staff check it first. */
export function AdForm({ pricing }: { pricing: Pricing }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { gate, dialog } = useAdultGate();
  const [f, setF] = useState(BLANK);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [days, setDays] = useState(7);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  useEffect(() => {
    if (!image) return setPreview('');
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  const send = useMutation({
    mutationFn: () => {
      const form = new FormData();
      for (const [k, v] of Object.entries(f)) if (v.trim()) form.append(k, v.trim());
      form.append('days', String(days));
      if (image) form.append('image', image);
      return api<Promotion[]>('/promotions/ads', { method: 'POST', body: form });
    },
    onSuccess: (list) => {
      qc.setQueryData(['promotions', 'mine'], list);
      setF(BLANK);
      setImage(null);
      toast('Sent. We look at every ad before it runs.', { tone: 'good' });
    },
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        gate(() => send.mutate());
      }}
    >
      <p className="text-sm text-ink-2">For art shops, galleries, schools and events. The picture must be made by people, like everything on Tulio. Its days start once we approve it.</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Company" htmlFor="ad-company">
          <input id="ad-company" className="field" required minLength={2} maxLength={80} value={f.company} onChange={set('company')} />
        </Field>
        <Field label="Link" htmlFor="ad-link">
          <input id="ad-link" className="field" type="url" required maxLength={500} pattern="https://.+" title="A link that starts with https://" value={f.linkUrl} onChange={set('linkUrl')} />
        </Field>
      </div>
      <Field label="Headline" htmlFor="ad-headline">
        <input id="ad-headline" className="field" required minLength={5} maxLength={90} value={f.headline} onChange={set('headline')} />
      </Field>
      <Field label="Text (optional)" htmlFor="ad-body">
        <textarea id="ad-body" className="field" rows={2} maxLength={200} value={f.body} onChange={set('body')} />
      </Field>
      <Field label="Picture" htmlFor="ad-image" hint="Shown 4 wide by 3 high.">
        <input id="ad-image" key={image ? 'has' : 'none'} type="file" accept={IMAGE_ACCEPT} className="block w-full text-sm file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border-0 file:bg-surface-2 file:px-4 file:font-semibold file:text-ink" onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
      </Field>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Your ad’s picture" className="aspect-[4/3] w-52 rounded-2xl object-cover" />
      )}
      <DaysPicker days={days} onChange={setDays} dayCents={pricing.regular.adDayCents} isFree={pricing.isFree} />
      <ErrorBox error={send.error} />
      <button className="btn btn-primary" disabled={send.isPending || !image}>
        <Busy on={send.isPending}>Send for review</Busy>
      </button>
      {dialog}
    </form>
  );
}
