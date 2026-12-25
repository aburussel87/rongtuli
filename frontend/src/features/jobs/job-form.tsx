'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BackLink, Busy, ErrorBox, Field } from '@/components/ui';
import { PageHeader } from '@/components/layout/page-header';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { OffPlatformWarning } from '@/features/protect/off-platform-warning';
import { ProtectNote } from '@/features/protect/protect-note';
import { post } from '@/lib/api';
import { CATEGORY_LABEL, dollarsToCents } from '@/lib/format';
import type { JobDetail } from './types';

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export function JobForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const { gate, dialog } = useAdultGate();
  const [f, setF] = useState({ title: '', description: '', category: 'ILLUSTRATION', min: '', max: '', deadline: inDays(14), spots: '20' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const send = useMutation({
    mutationFn: () =>
      post<JobDetail>('/jobs', {
        title: f.title,
        description: f.description,
        category: f.category,
        budgetMinCents: dollarsToCents(f.min),
        budgetMaxCents: dollarsToCents(f.max),
        deadline: f.deadline,
        maxApplications: Number(f.spots),
      }),
    onSuccess: (job) => {
      void qc.invalidateQueries({ queryKey: ['jobs'] });
      router.push(`/jobs/${job.id}`);
    },
  });
  return (
    <div className="max-w-3xl">
      <BackLink href="/jobs">Jobs</BackLink>
      <PageHeader title="Post a job" note="Free for you. Artists apply with a price and a date, and you choose one." />
      <form
        className="card space-y-5 p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          gate(() => send.mutate());
        }}
      >
        <Field label="What do you need?" htmlFor="job-title">
          <input id="job-title" className="field" required minLength={5} maxLength={120} value={f.title} onChange={set('title')} placeholder="Cover illustration for a children’s book" />
        </Field>
        <Field label="Describe it" htmlFor="job-text" hint="Size, style, what it is for, how many pieces, file formats. The clearer it is, the better the offers.">
          <textarea id="job-text" className="field" rows={7} required minLength={30} maxLength={4000} value={f.description} onChange={set('description')} />
        </Field>
        <OffPlatformWarning text={f.description} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Kind of art" htmlFor="job-kind">
            <select id="job-kind" className="field" value={f.category} onChange={set('category')}>
              {Object.entries(CATEGORY_LABEL).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Last day to apply" htmlFor="job-until">
            <input id="job-until" className="field" type="date" required min={inDays(0)} value={f.deadline} onChange={set('deadline')} />
          </Field>
          <Field label="Budget from (USD)" htmlFor="job-min">
            <input id="job-min" className="field" inputMode="decimal" required value={f.min} onChange={set('min')} placeholder="50" />
          </Field>
          <Field label="Budget up to (USD)" htmlFor="job-max">
            <input id="job-max" className="field" inputMode="decimal" required value={f.max} onChange={set('max')} placeholder="150" />
          </Field>
          <Field label="Most applications" htmlFor="job-spots" hint="The job stops taking applications at this number.">
            <input id="job-spots" className="field" type="number" required min={1} max={100} value={f.spots} onChange={set('spots')} />
          </Field>
        </div>
        <ProtectNote>You pay only after choosing an artist, and we hold the payment until you confirm the finished piece.</ProtectNote>
        <ErrorBox error={send.error} />
        <button className="btn btn-primary w-full sm:w-auto" disabled={send.isPending}>
          <Busy on={send.isPending}>Post job</Busy>
        </button>
      </form>
      {dialog}
    </div>
  );
}
