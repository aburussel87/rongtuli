'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ErrorBox } from '@/components/ui';
import { get } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { date, money } from '@/lib/format';
import { EvidenceForm } from './evidence-form';
import { EvidenceList } from './evidence-list';
import { CASE_LABEL } from './reasons';
import type { Dispute } from './types';

const OUTCOME: Record<Dispute['status'], { label: string; tone: string; text: string }> = {
  OPEN: { label: 'Under review', tone: 'bg-warn-soft text-warn', text: 'The payment is held until this is decided. Our team reads the order, your messages on Tulio and everything added below.' },
  REFUNDED: { label: 'Refunded', tone: 'bg-good-soft text-good', text: 'Tulio decided the buyer gets everything back.' },
  PARTIAL_REFUND: { label: 'Payment split', tone: 'bg-good-soft text-good', text: 'Tulio decided to split the payment between you.' },
  RELEASED: { label: 'Payment released', tone: 'bg-primary-soft text-primary', text: 'Tulio decided the payment goes to the artist.' },
};

export function DisputeView({ id }: { id: string }) {
  const { me } = useMe();
  const q = useQuery({ queryKey: ['dispute', id], queryFn: () => get<Dispute>(`/disputes/${id}`) });
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const d = q.data;
  const o = OUTCOME[d.status];
  const about = d.order
    ? { href: `${d.order.seller?.id === me?.id ? '/studio' : ''}/orders/${d.order.id}`, label: `Order ${d.order.code}` }
    : d.commission
      ? { href: `/commissions/${d.commission.id}`, label: `Commission #${d.commission.number}: ${d.commission.title}` }
      : null;
  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="h1">Your case</h1>
          {about && (
            <Link href={about.href} className="link mt-1 inline-block break-words text-sm">
              {about.label}
            </Link>
          )}
        </div>
        <span className={`pill ${o.tone}`}>{o.label}</span>
      </div>
      <p className="mt-5 rounded-2xl bg-primary-soft/70 px-4 py-3 text-sm">{o.text}</p>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <Fact label="Payment">{money(d.paidCents)}</Fact>
        {d.status === 'OPEN' && d.evidenceDueAt && <Fact label="Add evidence by">{date(d.evidenceDueAt)}</Fact>}
        {d.status === 'OPEN' && d.decisionDueAt && <Fact label="Decision by">{date(d.decisionDueAt)}</Fact>}
        {d.refundCents ? <Fact label="Back to the buyer">{money(d.refundCents)}</Fact> : null}
      </dl>

      {d.decidedAt && (
        <section className="card mt-5 p-5 text-sm">
          <h2 className="h2">The decision</h2>
          <p className="mt-1 text-muted">{date(d.decidedAt)}</p>
          {d.decisionNote && <p className="mt-3 whitespace-pre-wrap break-words">{d.decisionNote}</p>}
        </section>
      )}

      <section className="card mt-5 p-5 text-sm">
        <h2 className="h2">{CASE_LABEL[d.kind]}</h2>
        <p className="mt-1 text-muted">
          Opened by {d.openedBy?.id === me?.id ? 'you' : (d.openedBy?.displayName ?? 'a member')} on {date(d.createdAt)}
        </p>
        <p className="mt-3 whitespace-pre-wrap break-words">{d.reason}</p>
      </section>

      <section className="card mt-5 p-5">
        <h2 className="h2 mb-4">Evidence</h2>
        <EvidenceList evidence={d.evidence} myId={me?.id} />
        {d.canAddEvidence && <EvidenceForm id={id} />}
        {d.status === 'OPEN' && !d.canAddEvidence && <p className="mt-4 text-sm text-muted">The time to add evidence is over. Our team is deciding now.</p>}
      </section>

      <p className="mt-4 text-xs text-muted">
        Only what happened on Tulio counts as evidence, and our decision is final on Tulio. It does not affect your legal rights. Read{' '}
        <Link href="/legal/protect" className="link">
          how cases are decided
        </Link>
        .
      </p>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <div className="card p-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 font-bold">{children}</dd>
    </div>
  );
}
