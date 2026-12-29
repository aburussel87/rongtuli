'use client';
import { Skeleton } from '@/components/skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Check } from '@/components/icons';
import { PriceTag } from '@/components/price-tag';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { get, post } from '@/lib/api';
import { bdTime } from '@/lib/bd-time';
import { date, money } from '@/lib/format';
import { cost, count } from '@/lib/pricing';
import { useToast } from '@/lib/toast';
import { INCLUDED } from './included';
import type { Plan } from './types';

const STATUS: Record<Plan['status'], { label: string; tone: string }> = {
  FREE: { label: 'Free', tone: 'bg-good-soft text-good' },
  ACTIVE: { label: 'Active', tone: 'bg-good-soft text-good' },
  GRACE: { label: 'Payment due', tone: 'bg-warn-soft text-warn' },
  BASIC: { label: 'You are on the free plan', tone: 'bg-surface-2 text-ink-2' },
};

function explain(p: Plan): string {
  const price = money(p.monthlyCents);
  const { gift } = p;
  if (gift && (p.status === 'FREE' || p.status === 'ACTIVE')) {
    const before = p.status === 'FREE' ? (p.until ? `Free for everyone until ${bdTime(p.until)}.` : 'Everything below is free right now.') : gift.from ? `Paid until ${date(gift.from)}.` : '';
    const days = gift.from ? `Then you have ${count(gift.daysLeft, 'free day')} from Tulio, until ${date(gift.until)}.` : `Free days from Tulio: ${count(gift.daysLeft, 'day')} left, until ${date(gift.until)}.`;
    const after = p.cancelled ? 'You cancelled your plan, so it ends then.' : p.monthlyCents ? `After that it is ${price} a month.` : '';
    return [before, days, after].filter(Boolean).join(' ');
  }
  switch (p.status) {
    case 'FREE':
      return p.until ? `Free until ${bdTime(p.until)}. After that it is ${price} a month.` : 'Everything below is free right now. We will tell you well before that changes.';
    case 'ACTIVE':
      return p.cancelled ? `Cancelled. You can keep selling until ${date(p.until)}.` : `Paid until ${date(p.until)}. The next payment is ${price}.`;
    case 'GRACE':
      return `Your payment of ${price} was due on ${date(p.dueAt)}. Pay before ${date(p.until)} to keep selling.`;
    case 'BASIC':
      return `The free plan has room for ${p.freeArtworks} artworks, shown and for sale. You have ${p.artworks}${p.hidden ? `, of which ${p.hidden} hidden` : ''}. Pay for unlimited artworks, commissions and job applications.`;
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
  if (q.isLoading) return <Skeleton of="panel" />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const p = q.data;
  const s = STATUS[p.status];
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="h2">Artist plan</h3>
          <p className="mt-1 text-3xl font-extrabold tracking-tight">
            <PriceTag cost={cost(p.status === 'FREE' ? 0 : p.monthlyCents, Math.max(p.compareCents ?? 0, p.monthlyCents))} show={money} unit="a month" />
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
          You can sell until {date(p.until)}. Then you keep {p.freeArtworks} artworks of your choice; the others are hidden, and commissions close.{p.payments.length > 0 && ' The month you paid for is not refunded.'}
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
