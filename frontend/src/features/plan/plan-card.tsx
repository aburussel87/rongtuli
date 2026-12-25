'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Check } from '@/components/icons';
import { Busy, ErrorBox, Modal, PageLoader } from '@/components/ui';
import { get, post } from '@/lib/api';
import { date, money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Plan } from './types';

const INCLUDED = ['Your artist page', 'Unlimited uploads', 'Selling originals, prints and downloads', 'Commissions', 'Tulio Protect on every sale', 'Applying on the jobs board'];

const STATUS: Record<Plan['status'], { label: string; tone: string }> = {
  FREE: { label: 'Free', tone: 'bg-good-soft text-good' },
  ACTIVE: { label: 'Active', tone: 'bg-good-soft text-good' },
  GRACE: { label: 'Payment due', tone: 'bg-warn-soft text-warn' },
  PAUSED: { label: 'Selling paused', tone: 'bg-bad-soft text-bad' },
};

function explain(p: Plan): string {
  const price = money(p.monthlyCents);
  switch (p.status) {
    case 'FREE':
      return p.until ? `Free until ${date(p.until)}. After that it is ${price} a month.` : 'Everything below is free right now. We will tell you well before that changes.';
    case 'ACTIVE':
      return p.cancelled ? `Cancelled. You can keep selling until ${date(p.until)}.` : `Paid until ${date(p.until)}. The next payment is ${price}.`;
    case 'GRACE':
      return `Your payment of ${price} was due on ${date(p.dueAt)}. Pay before ${date(p.until)} to keep selling.`;
    case 'PAUSED':
      return 'Your works for sale are hidden and you can’t take new orders. Orders in progress go on and stay protected. Pay to bring everything back.';
  }
}

export function PlanCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const [cancelling, setCancelling] = useState(false);
  const q = useQuery({ queryKey: ['plan'], queryFn: () => get<Plan>('/plan') });
  const act = useMutation({
    mutationFn: (path: 'pay' | 'cancel' | 'resume') => post<Plan>(`/plan/${path}`),
    onSuccess: (plan, path) => {
      qc.setQueryData(['plan'], plan);
      setCancelling(false);
      toast({ pay: 'Paid. Thank you!', cancel: 'Plan cancelled', resume: 'Your plan goes on' }[path], { tone: 'good' });
    },
  });
  if (q.isLoading) return <PageLoader />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const p = q.data;
  const s = STATUS[p.status];
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="h2">Artist plan</h3>
          <p className="mt-1 text-3xl font-extrabold tracking-tight">
            {p.monthlyCents ? money(p.monthlyCents) : 'Free'}
            {p.monthlyCents > 0 && <span className="text-sm font-semibold text-muted"> a month</span>}
          </p>
        </div>
        <span className={`pill ${s.tone}`}>{s.label}</span>
      </div>
      <p className="mt-3 text-sm text-ink-2">{explain(p)}</p>
      <ul className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
        {INCLUDED.map((t) => (
          <li key={t} className="flex items-center gap-2">
            <Check size={16} className="shrink-0 text-good" /> {t}
          </li>
        ))}
      </ul>
      <div className="mt-4 empty:hidden">
        <ErrorBox error={act.error} />
      </div>
      {(p.canPay || p.status === 'ACTIVE') && (
        <div className="mt-5 flex flex-wrap gap-2">
          {p.canPay && (
            <button className="btn btn-primary" disabled={act.isPending} onClick={() => act.mutate('pay')}>
              <Busy on={act.isPending && act.variables === 'pay'}>Pay {money(p.monthlyCents)} for a month</Busy>
            </button>
          )}
          {p.status === 'ACTIVE' &&
            (p.cancelled ? (
              <button className="btn btn-soft" disabled={act.isPending} onClick={() => act.mutate('resume')}>
                Keep my plan
              </button>
            ) : (
              <button className="btn btn-ghost" onClick={() => setCancelling(true)}>
                Cancel plan
              </button>
            ))}
        </div>
      )}
      {p.payments.length > 0 && (
        <details className="mt-5 border-t border-line pt-4 text-sm">
          <summary className="cursor-pointer font-semibold">Payments</summary>
          <ul className="mt-3 space-y-2">
            {p.payments.map((x) => (
              <li key={x.id} className="flex justify-between gap-3">
                <span className="text-muted">
                  {date(x.periodStart)} to {date(x.periodEnd)}
                </span>
                <b>{money(x.amountCents)}</b>
              </li>
            ))}
          </ul>
        </details>
      )}
      <Modal open={cancelling} onClose={() => setCancelling(false)} title="Cancel your plan?">
        <p className="text-sm text-ink-2">
          You can sell until {date(p.until)}. Then your works for sale are hidden and new orders are paused. The month you paid for is not refunded.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setCancelling(false)}>
            Keep it
          </button>
          <button className="btn btn-danger" disabled={act.isPending} onClick={() => act.mutate('cancel')}>
            <Busy on={act.isPending}>Cancel plan</Busy>
          </button>
        </div>
      </Modal>
    </section>
  );
}
