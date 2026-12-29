'use client';
import Link from 'next/link';
import { useState } from 'react';
import { PriceTag } from '@/components/price-tag';
import { Busy, ErrorBox, Field } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { OffPlatformWarning } from '@/features/protect/off-platform-warning';
import { FormBar } from '@/features/posting/form-bar';
import { DueFields, USUAL_DELIVERY_DAYS } from '@/features/posting/due-fields';
import { toPaisa } from '@/lib/format';
import { cost, costOf, count } from '@/lib/pricing';
import { usePricing } from '@/lib/use-pricing';
import type { JobDetail } from './types';
import type { JobActions } from './use-job';

export function ApplyForm({ job, act }: { job: JobDetail; act: JobActions }) {
  const { gate, dialog } = useAdultGate();
  const [f, setF] = useState({ message: '', price: '', due: '', delivery: USUAL_DELIVERY_DAYS });
  const credits = job.creditsPerApplication;
  const pricing = usePricing();
  const price = cost(credits, pricing && costOf(pricing, 'creditsPerApplication').was);
  const short = job.myCredits < credits;
  return (
    <section className="card p-5">
      <h2 className="h2">Send your offer</h2>
      <p className="mt-1 text-sm text-muted">
        {price.was > 0 && (
          <>
            Applying: <PriceTag cost={price} show={(n) => count(n, 'credit')} className="font-semibold" />
            {credits > 0 && '. '}
          </>
        )}
        {credits > 0 ? `${price.was ? '' : `Applying uses ${count(credits, 'credit')}. `}You have ${job.myCredits}. Credits come back only if Tulio removes the job.` : !price.was && 'Applying is free right now.'}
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
            gate(() => act.mutate({ path: 'apply', body: { message: f.message, priceCents: toPaisa(f.price), dueDate: f.due, deliveryDays: job.form === 'HARD_COPY' ? Number(f.delivery) : undefined } }));
          }}
        >
          {job.form && <FormBar form={job.form} toMake />}
          <Field label="Why you?" htmlFor="apply-text">
            <textarea id="apply-text" className="field" rows={5} required minLength={20} maxLength={2000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="How you would do it, and similar work you made" />
          </Field>
          <OffPlatformWarning text={f.message} />
          <Field label="Your price (৳)" htmlFor="apply-price" hint={job.form === 'HARD_COPY' ? 'Everything the buyer pays, delivery included.' : undefined}>
            <input id="apply-price" className="field" inputMode="decimal" required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
          </Field>
          <DueFields id="apply" form={job.form} due={f.due} delivery={f.delivery} onChange={(v) => setF({ ...f, ...v })} />
          <p className="hint">Only promise a day you can keep: being on time earns experience, not finishing costs it.</p>
          <ErrorBox error={act.error} />
          <button className="btn btn-primary w-full" disabled={act.isPending}>
            <Busy on={act.isPending}>{credits ? `Apply for ${count(credits, 'credit')}` : 'Apply'}</Busy>
          </button>
        </form>
      )}
      {dialog}
    </section>
  );
}
