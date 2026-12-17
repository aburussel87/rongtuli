'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { NoteDialog, PageHeader, StatusPill } from '@/components/admin';
import { BackLink, ErrorBox, Field, PageLoader } from '@/components/ui';
import { get, post } from '@/lib/api';
import { can, useStaff } from '@/lib/auth';
import { dateTime, dollarsToCents, money } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface Person {
  id: string;
  username: string;
  displayName: string;
}
interface Dispute {
  id: string;
  status: string;
  reason: string;
  refundCents: number | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  openedBy: Person | null;
  decidedBy: Person | null;
  order: {
    id: string;
    number: number;
    status: string;
    totalCents: number;
    trackingNumber: string | null;
    carrier: string | null;
    deliveredAt: string | null;
    buyer: Person | null;
    seller: Person | null;
    items: { id: string; artworkTitle: string; listingName: string; quantity: number }[];
  } | null;
  commission: {
    id: string;
    number: number;
    title: string;
    status: string;
    depositCents: number | null;
    balanceCents: number | null;
    depositPaidAt: string | null;
    balancePaidAt: string | null;
    brief: string;
    buyer: Person | null;
    artist: Person | null;
  } | null;
}

type Outcome = 'REFUNDED' | 'PARTIAL_REFUND' | 'RELEASED';
const OUTCOMES: { value: Outcome; label: string; help: string }[] = [
  { value: 'REFUNDED', label: 'Full refund', help: 'Everything the buyer paid is refunded and the seller payout is cancelled.' },
  { value: 'PARTIAL_REFUND', label: 'Partial refund', help: 'Refund part of the payment; the rest is paid out to the seller.' },
  { value: 'RELEASED', label: 'Release payout', help: 'No refund. The held payout is released to the seller.' },
];

const PersonLink = ({ p }: { p: Person | null }) => (p ? <Link href={`/users/${p.id}`} className="link">@{p.username}</Link> : <>—</>);

export default function DisputePage() {
  const { id } = useParams<{ id: string }>();
  const { me } = useStaff();
  const qc = useQueryClient();
  const toast = useToast();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [amount, setAmount] = useState('');
  const q = useQuery({ queryKey: ['dispute', id], queryFn: () => get<Dispute>(`/disputes/${id}`) });
  const decide = useMutation({
    mutationFn: (note: string) =>
      post(`/admin/disputes/${id}/decide`, { outcome, note, ...(outcome === 'PARTIAL_REFUND' ? { refundCents: dollarsToCents(amount) } : {}) }),
    onSuccess: () => {
      toast('Decision recorded. Both sides were told.', { tone: 'good' });
      setOutcome(null);
      void qc.invalidateQueries({ queryKey: ['dispute', id] });
      void qc.invalidateQueries({ queryKey: ['disputes'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (q.isLoading) return <PageLoader />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const d = q.data;
  const c = d.commission;
  const paid = d.order
    ? d.order.totalCents
    : (c?.depositPaidAt ? (c.depositCents ?? 0) : 0) + (c?.balancePaidAt ? (c.balanceCents ?? 0) : 0);
  const chosen = OUTCOMES.find((o) => o.value === outcome);

  return (
    <div className="max-w-5xl">
      <BackLink href="/disputes">Disputes</BackLink>
      <PageHeader
        title={d.order ? `Order #${d.order.number}` : c ? `Commission #${c.number}` : 'Case'}
        sub={`Opened ${dateTime(d.createdAt)} by @${d.openedBy?.username ?? '—'}`}
        action={<StatusPill status={d.status} />}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <h2 className="mb-2 text-sm font-bold">The complaint</h2>
            <p className="whitespace-pre-wrap break-words text-sm">{d.reason}</p>
            <p className="mt-3 text-xs text-muted">
              Ask both sides for photos, tracking and messages before deciding. Commission messages are visible to staff on the commission's page on the site.
            </p>
          </section>

          {d.status === 'OPEN' ? (
            can(me, 'disputes.decide') ? (
              <section className="card p-5">
                <h2 className="mb-1 text-sm font-bold">Decide</h2>
                <p className="mb-3 text-xs text-muted">The buyer paid {money(paid)} in total.</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {OUTCOMES.map((o) => (
                    <button key={o.value} className="rounded-2xl bg-surface-2 p-3 text-left text-sm transition hover:-translate-y-0.5" onClick={() => setOutcome(o.value)}>
                      <span className="block font-bold">{o.label}</span>
                      <span className="text-xs text-muted">{o.help}</span>
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">An admin makes the final decision on disputes.</p>
            )
          ) : (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-bold">Decision</h2>
              {d.refundCents ? <p className="font-semibold">Refunded {money(d.refundCents)}</p> : <p className="font-semibold">No refund</p>}
              {d.decisionNote && <p className="mt-1 whitespace-pre-wrap break-words">{d.decisionNote}</p>}
              <p className="mt-2 text-xs text-muted">
                By @{d.decidedBy?.username ?? '—'} · {dateTime(d.decidedAt)}
              </p>
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          {d.order && (
            <section className="card space-y-1.5 p-5 text-sm">
              <h2 className="mb-1 font-bold">Order</h2>
              <p>
                Buyer: <PersonLink p={d.order.buyer} /> · Seller: <PersonLink p={d.order.seller} />
              </p>
              {d.order.items.map((i) => (
                <p key={i.id} className="text-ink-2">
                  {i.artworkTitle} · {i.listingName} × {i.quantity}
                </p>
              ))}
              <p>Total {money(d.order.totalCents)} · status {d.order.status.toLowerCase()}</p>
              {d.order.trackingNumber && (
                <p>
                  {d.order.carrier} <span className="font-mono">{d.order.trackingNumber}</span>
                </p>
              )}
              {can(me, 'orders') && (
                <Link href={`/orders/${d.order.id}`} className="link">
                  Full order →
                </Link>
              )}
            </section>
          )}
          {c && (
            <section className="card space-y-1.5 p-5 text-sm">
              <h2 className="mb-1 font-bold">{c.title}</h2>
              <p>
                Buyer: <PersonLink p={c.buyer} /> · Artist: <PersonLink p={c.artist} />
              </p>
              <p>
                Deposit {money(c.depositCents)} {c.depositPaidAt ? '(paid)' : '(unpaid)'} · Balance {money(c.balanceCents)} {c.balancePaidAt ? '(paid)' : '(unpaid)'}
              </p>
              <p className="whitespace-pre-wrap break-words text-xs text-ink-2">{c.brief}</p>
            </section>
          )}
        </aside>
      </div>

      <NoteDialog
        open={!!outcome}
        title={chosen?.label ?? ''}
        body={
          <>
            {chosen?.help} Both sides see your note.
          </>
        }
        confirm="Record decision"
        danger={outcome !== 'RELEASED'}
        pending={decide.isPending}
        error={decide.error}
        onClose={() => setOutcome(null)}
        onConfirm={(note) => decide.mutate(note)}
        extra={
          outcome === 'PARTIAL_REFUND' ? (
            <Field label={`Refund amount (USD, less than ${money(paid)})`}>
              <input className="field" inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
          ) : undefined
        }
      />
    </div>
  );
}
