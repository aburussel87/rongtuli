'use client';
import Link from 'next/link';
import { useState } from 'react';
import { PriceTag } from '@/components/price-tag';
import { Busy, ErrorBox, Field } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { OffPlatformWarning } from '@/features/protect/off-platform-warning';
import { toPaisa } from '@/lib/format';
import { count } from '@/lib/pricing';
import { usePricing } from '@/lib/use-pricing';
import type { JobDetail } from './types';
import type { JobActions } from './use-job';

export function ApplyForm({ job, act }: { job: JobDetail; act: JobActions }) {
  const { gate, dialog } = useAdultGate();
  const [f, setF] = useState({ message: '', price: '', due: '' });
  const cost = job.creditsPerApplication;
  const pricing = usePricing();
  const usual = pricing?.isFree && pricing.regular.creditsPerApplication;
  const short = job.myCredits < cost;
  return (
    <section className="card p-5">
      <h2 className="h2">Send your offer</h2>
      <p className="mt-1 text-sm text-muted">
        {cost === 0 && usual ? (
          <>
            Applying: <PriceTag usual={count(usual, 'credit')} isFree className="font-semibold" />
          </>
        ) : cost === 0 ? 'Applying is free right now.' : `Applying uses ${count(cost, 'credit')}. You have ${job.myCredits}. Credits come back only if Tulio removes the job.`}
      </p>
      {short ? (
        <Link href="/studio/plan#credits" className="btn btn-primary mt-4">
          Get credits
        </Link>
      ) : (
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            gate(() => act.mutate({ path: 'apply', body: { message: f.message, priceCents: toPaisa(f.price), dueDate: f.due } }));
          }}
        >
          <Field label="Why you?" htmlFor="apply-text">
            <textarea id="apply-text" className="field" rows={5} required minLength={20} maxLength={2000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="How you would do it, and similar work you made" />
          </Field>
          <OffPlatformWarning text={f.message} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Your price (৳)" htmlFor="apply-price">
              <input id="apply-price" className="field" inputMode="decimal" required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
            </Field>
            <Field label="Finished by" htmlFor="apply-due">
              <input id="apply-due" className="field" type="date" required min={new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
            </Field>
          </div>
          <ErrorBox error={act.error} />
          <button className="btn btn-primary w-full" disabled={act.isPending}>
            <Busy on={act.isPending}>{cost ? `Apply for ${count(cost, 'credit')}` : 'Apply'}</Busy>
          </button>
        </form>
      )}
      {dialog}
    </section>
  );
}
