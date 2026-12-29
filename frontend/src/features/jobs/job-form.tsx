'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BackLink, ErrorBox, Field } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { BriefField } from '@/features/posting/brief-field';
import { daysTo, inDays, today } from '@/features/posting/days';
import { FormBar } from '@/features/posting/form-bar';
import { FormChoice } from '@/features/posting/form-choice';
import { PostingQuestions } from '@/features/posting/posting-questions';
import { TimeBar } from '@/features/posting/time-bar';
import { Wizard } from '@/features/posting/wizard';
import { FORMS, STEPS, type Form } from '@/features/posting/words';
import { ProtectNote } from '@/features/protect/protect-note';
import { post } from '@/lib/api';
import { CATEGORY_LABEL, date, toPaisa } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { JobFacts } from './job-facts';
import type { Job, JobDetail } from './types';

/** Posting a job, one question at a time. */
export function JobForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { gate, dialog } = useAdultGate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>('HARD_COPY');
  const [f, setF] = useState({ title: '', description: '', category: 'ILLUSTRATION', min: '', max: '', neededBy: '', deadline: inDays(14), spots: '20' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const body = {
    title: f.title,
    description: f.description,
    category: f.category,
    form,
    budgetMinCents: toPaisa(f.min) ?? 0,
    budgetMaxCents: toPaisa(f.max) ?? 0,
    deadline: f.deadline,
    neededBy: f.neededBy || undefined,
    maxApplications: Number(f.spots),
  };
  const send = useMutation({
    mutationFn: () => post<JobDetail>('/jobs', body),
    onSuccess: (job) => {
      void qc.invalidateQueries({ queryKey: ['jobs'] });
      toast('Your job is on the board', { tone: 'good' });
      router.push(`/jobs/${job.id}`);
    },
  });

  const wizard = { steps: STEPS.job, at: step, onStep: setStep };
  const bar = <FormBar form={form} onChange={() => setStep(0)} />;
  const checkMoney = () => {
    const problem =
      !body.budgetMinCents || !body.budgetMaxCents
        ? 'Fill in the budget in taka'
        : body.budgetMaxCents < body.budgetMinCents
          ? 'The highest budget can’t be less than the lowest'
          : f.neededBy && f.neededBy <= f.deadline
            ? 'The day you need it must be after the last day to apply'
            : null;
    if (problem) toast(problem, { tone: 'bad' });
    else setStep(3);
  };
  return (
    <div>
      <BackLink href="/jobs">Jobs</BackLink>
      {step === 0 && (
        <Wizard {...wizard} title={FORMS.title} note={FORMS.note}>
          <FormChoice
            onPick={(picked) => {
              setForm(picked);
              setStep(1);
            }}
          />
        </Wizard>
      )}
      {step === 1 && (
        <Wizard {...wizard} title="What should it be?" note="The clearer it is, the better the offers. Tap a word below the text to add it." next="Next" onNext={() => setStep(2)}>
          <div className="space-y-5">
            {bar}
            <div className="card space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_13rem]">
                <Field label="Title" htmlFor="job-title">
                  <input id="job-title" className="field" required minLength={5} maxLength={120} value={f.title} onChange={set('title')} placeholder={form === 'DIGITAL' ? 'Cover illustration for a children’s book' : 'Watercolour of our family house'} />
                </Field>
                <Field label="Kind of art" htmlFor="job-kind">
                  <select id="job-kind" className="field" value={f.category} onChange={set('category')}>
                    {Object.entries(CATEGORY_LABEL).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <BriefField id="job-text" label="Describe it" form={form} value={f.description} onChange={(description) => setF({ ...f, description })} min={30} max={4000} placeholder="What it shows, its style, what it is for…" />
            </div>
          </div>
        </Wizard>
      )}
      {step === 2 && (
        <Wizard {...wizard} title="How much, and by when?" note="Artists name their own price and date. This tells them what fits you." next="Next" onNext={checkMoney}>
          <div className="space-y-5">
            {bar}
            <div className="card space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Budget from (৳)" htmlFor="job-min">
                  <input id="job-min" className="field" inputMode="decimal" required value={f.min} onChange={set('min')} placeholder="2000" />
                </Field>
                <Field label="Up to (৳)" htmlFor="job-max">
                  <input id="job-max" className="field" inputMode="decimal" required value={f.max} onChange={set('max')} placeholder="5000" />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="Last day to apply" htmlFor="job-until">
                  <input id="job-until" className="field" type="date" required min={today()} value={f.deadline} onChange={set('deadline')} />
                </Field>
                <Field label="I need it by (optional)" htmlFor="job-needed">
                  <input id="job-needed" className="field" type="date" min={inDays(1, f.deadline || today())} value={f.neededBy} onChange={set('neededBy')} />
                </Field>
                <Field label="Most offers" htmlFor="job-spots">
                  <input id="job-spots" className="field" type="number" required min={1} max={100} value={f.spots} onChange={set('spots')} />
                </Field>
              </div>
              <JobTime deadline={f.deadline} neededBy={f.neededBy} form={form} />
            </div>
          </div>
        </Wizard>
      )}
      {step === 3 && (
        <Wizard {...wizard} title="Ready to post?" note="This is what artists see. Posting is free, and you choose who does it." next="Post job" busy={send.isPending} onNext={() => gate(() => send.mutate())}>
          <div className="space-y-6">
            <article className="card min-w-0 p-5">
              <h2 className="break-words font-display text-lg font-bold leading-snug">{f.title}</h2>
              <p className="mb-3 mt-1 text-sm text-muted">{CATEGORY_LABEL[f.category]}</p>
              <JobFacts job={{ ...body, neededBy: f.neededBy || null, applicationCount: 0, openSpots: body.maxApplications, acceptsApplications: true } as unknown as Job} />
              <p className="mt-4 whitespace-pre-wrap break-words border-t border-line pt-4 text-ink-2">{f.description}</p>
            </article>
            <ProtectNote>You pay only after choosing an artist, and we hold the payment until you confirm the finished piece.</ProtectNote>
            <ErrorBox error={send.error} />
            <PostingQuestions />
          </div>
        </Wizard>
      )}
      {dialog}
    </div>
  );
}

function JobTime({ deadline, neededBy, form }: { deadline: string; neededBy: string; form: Form }) {
  if (!deadline) return null;
  const offers = Math.max(1, daysTo(deadline));
  const left = neededBy ? daysTo(neededBy, deadline) : 0;
  return (
    <div className="rounded-2xl bg-surface-2 p-4">
      <TimeBar
        stretches={[{ label: 'Artists apply', days: offers, paint: 5 }, ...(left > 0 ? [{ label: form === 'DIGITAL' ? 'Work' : 'Work and delivery', days: left, paint: 1 } as const] : [])]}
        end={left > 0 ? `With you by ${date(neededBy)}` : 'Artists tell you when they can finish'}
      />
      <p className="mt-2 text-xs text-muted">You can choose an artist sooner. Then there is more time for the work.</p>
    </div>
  );
}
