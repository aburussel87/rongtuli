'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BackLink, Empty, ErrorBox, Field } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { BriefField } from '@/features/posting/brief-field';
import { daysTo, inDays } from '@/features/posting/days';
import { FormBar } from '@/features/posting/form-bar';
import { FormChoice } from '@/features/posting/form-choice';
import { PostingQuestions } from '@/features/posting/posting-questions';
import { Wizard } from '@/features/posting/wizard';
import { FORMS, STEPS, type Form } from '@/features/posting/words';
import { api, get, post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { toPaisa } from '@/lib/format';
import { count } from '@/lib/pricing';
import { useToast } from '@/lib/toast';
import { PackagePicker } from './package-picker';
import { ReferencePicker } from './reference-picker';
import { RequestSummary } from './request-summary';
import type { CommissionInfo } from './types';

export function CommissionRequestForm({ username }: { username: string }) {
  const router = useRouter();
  const toast = useToast();
  const { me, loading } = useMe();
  const { gate, dialog } = useAdultGate();
  const info = useQuery({ queryKey: ['commission-info', username], queryFn: () => get<CommissionInfo>(`/artists/${username}/commission-info`) });
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>('HARD_COPY');
  const [packageId, setPackageId] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [brief, setBrief] = useState('');
  const [intendedUse, setIntendedUse] = useState<'PERSONAL' | 'COMMERCIAL'>('PERSONAL');
  const [neededBy, setNeededBy] = useState('');
  const [budget, setBudget] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=/commission/${username}`);
  }, [loading, me, router, username]);
  useEffect(() => {
    if (info.data && !packageId) setPackageId(info.data.packages[0]?.id ?? null);
  }, [info.data, packageId]);

  const send = useMutation({
    mutationFn: async () => {
      const c = await post<{ id: string }>('/commissions', {
        artistUsername: username,
        packageId,
        form,
        subject: subject.trim() || undefined,
        brief,
        intendedUse,
        neededBy: neededBy || undefined,
        budgetCents: toPaisa(budget),
      });
      if (files.length) {
        const fd = new FormData();
        files.forEach((f) => fd.append('images', f));
        try {
          await api(`/commissions/${c.id}/references`, { method: 'POST', body: fd });
        } catch {
          toast('Request sent, but the reference images could not be uploaded. Add them from the commission page.', { tone: 'bad' });
        }
      }
      return c;
    },
    onSuccess: (c) => {
      toast('Request sent! The artist will reply with a quote.', { tone: 'good' });
      router.push(`/commissions/${c.id}`);
    },
  });

  if (loading || info.isLoading) return <PageSkeleton />;
  if (info.error || !info.data) return <ErrorBox error={info.error ?? 'Artist not found'} />;
  const a = info.data;
  const pkg = a.packages.find((p) => p.id === packageId) ?? null;

  if (me?.username === a.username) {
    return <Empty title="This is your own commission page" body="Buyers see the packages below when they ask you for a commission." action={<Link href="/studio/commissions" className="btn btn-primary">Manage packages</Link>} />;
  }
  if (!a.commissionsOpen || a.packages.length === 0 || a.slotsLeft === 0) {
    return (
      <Empty
        title={`${a.displayName} isn't taking commissions right now`}
        body="Follow them to hear when slots open up again."
        action={
          <Link href={`/@${a.username}`} className="btn btn-primary">
            Back to profile
          </Link>
        }
      />
    );
  }

  const wizard = { steps: STEPS.commission, at: step, onStep: setStep };
  const bar = <FormBar form={form} onChange={() => setStep(0)} />;
  return (
    <div>
      <BackLink href={`/@${a.username}`}>{a.displayName}</BackLink>
      {step === 0 && (
        <Wizard {...wizard} title={FORMS.title} note={`${a.displayName} usually replies within ${count(a.commissionReplyDays, 'day')}. ${a.slotsLeft} of ${a.commissionSlots} slots open.`}>
          <FormChoice
            onPick={(picked) => {
              setForm(picked);
              setStep(1);
            }}
          />
        </Wizard>
      )}
      {step === 1 && (
        <Wizard {...wizard} title="Choose a package" note={`What ${a.displayName} offers. The final price comes with their answer.`} next="Next" onNext={() => pkg && setStep(2)}>
          <div className="space-y-5">
            {bar}
            <PackagePicker packages={a.packages} packageId={packageId} onPick={setPackageId} />
          </div>
        </Wizard>
      )}
      {step === 2 && (
        <Wizard {...wizard} title="What’s your idea?" note="Tap a word below the text to add it. Pictures say even more." next="Next" onNext={() => setStep(3)}>
          <div className="space-y-5">
            {bar}
            <div className="card space-y-5 p-5 sm:p-6">
              <Field label="Short title (optional)" htmlFor="subject" hint="e.g. your pet's name or the album title">
                <input id="subject" className="field" maxLength={40} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Biscuit" />
              </Field>
              <BriefField id="brief" label="Your brief" form={form} value={brief} onChange={setBrief} min={10} max={3000} placeholder="A portrait of my dog Biscuit sitting in the garden in warm evening light…" />
              <ReferencePicker files={files} setFiles={setFiles} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="How will you use it?" htmlFor="use">
                  <select id="use" className="field" value={intendedUse} onChange={(e) => setIntendedUse(e.target.value as 'PERSONAL' | 'COMMERCIAL')}>
                    <option value="PERSONAL">Personal use</option>
                    <option value="COMMERCIAL">Commercial use</option>
                  </select>
                </Field>
                <Field label="Needed by (optional)" htmlFor="needed">
                  <input id="needed" type="date" min={inDays(1)} className="field" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
                </Field>
                <Field label="Budget in taka (optional)" htmlFor="budget">
                  <input id="budget" inputMode="decimal" className="field" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder={pkg ? String(pkg.priceCents / 100) : ''} />
                </Field>
              </div>
              {intendedUse === 'COMMERCIAL' && <p className="hint">Commercial use (merch, covers, ads) usually costs more. The artist will include it in their quote.</p>}
              {pkg && neededBy && daysTo(neededBy) < pkg.turnaroundDays && (
                <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
                  This package usually takes about {count(pkg.turnaroundDays, 'day')}. In {count(daysTo(neededBy), 'day')} it may cost more, or not be possible.
                </p>
              )}
            </div>
          </div>
        </Wizard>
      )}
      {step === 3 && (
        <Wizard {...wizard} title="Ready to send?" note="Sending is free. You pay only when you accept the artist’s price and date." next="Send request" busy={send.isPending} onNext={() => gate(() => send.mutate())}>
          <div className="space-y-6">
            <RequestSummary a={a} pkg={pkg} form={form} subject={subject} brief={brief} files={files} neededBy={neededBy} budget={budget} />
            <ErrorBox error={send.error} />
            <PostingQuestions />
          </div>
        </Wizard>
      )}
      {dialog}
    </div>
  );
}
