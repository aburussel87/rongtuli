'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { RequireLogin } from '@/components/require-login';
import { ErrorBox, PageLoader } from '@/components/ui';
import { get } from '@/lib/api';
import { date, money } from '@/lib/format';
import type { Person } from '@/lib/types';

interface Dispute {
  id: string;
  status: 'OPEN' | 'REFUNDED' | 'PARTIAL_REFUND' | 'RELEASED';
  reason: string;
  refundCents: number | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  openedBy: Person | null;
  order: { id: string; number: number; totalCents: number; buyer: Person | null; seller: Person | null } | null;
  commission: { id: string; number: number; title: string; buyer: Person | null; artist: Person | null } | null;
}

const OUTCOME: Record<Dispute['status'], { label: string; tone: string; text: string }> = {
  OPEN: { label: 'Under review', tone: 'bg-warn-soft text-warn', text: 'Support is reviewing this case, usually within 5 business days. Payouts are paused until then. Keep talking in messages and add any photos or tracking there.' },
  REFUNDED: { label: 'Refunded', tone: 'bg-good-soft text-good', text: 'Support decided the buyer gets a full refund.' },
  PARTIAL_REFUND: { label: 'Partly refunded', tone: 'bg-good-soft text-good', text: 'Support decided the buyer gets part of the payment back.' },
  RELEASED: { label: 'Payout released', tone: 'bg-primary-soft text-primary', text: 'Support decided the payment goes to the artist.' },
};

function Case() {
  const { id } = useParams<{ id: string }>();
  const q = useQuery({ queryKey: ['dispute', id], queryFn: () => get<Dispute>(`/disputes/${id}`) });
  if (q.isLoading) return <PageLoader />;
  if (!q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const d = q.data;
  const o = OUTCOME[d.status];
  const about = d.order
    ? { href: `/orders/${d.order.id}`, label: `Order #${d.order.number}` }
    : d.commission
      ? { href: `/commissions/${d.commission.id}`, label: `Commission #${d.commission.number}: ${d.commission.title}` }
      : null;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="h1">Support case</h1>
          {about && (
            <Link href={about.href} className="link mt-1 inline-block text-sm">
              {about.label}
            </Link>
          )}
        </div>
        <span className={`pill ${o.tone}`}>{o.label}</span>
      </div>
      <p className="mt-5 rounded-2xl bg-primary-soft/70 px-4 py-3 text-sm">{o.text}</p>
      <section className="card mt-5 space-y-4 p-5 text-sm">
        <div>
          <p className="text-muted">
            Opened by {d.openedBy?.displayName ?? 'a member'} on {date(d.createdAt)}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words">{d.reason}</p>
        </div>
        {d.decidedAt && (
          <div className="border-t border-line pt-4">
            <p className="text-muted">Decision on {date(d.decidedAt)}</p>
            {d.refundCents ? <p className="mt-1 font-semibold">Refund: {money(d.refundCents)}</p> : null}
            {d.decisionNote && <p className="mt-1 whitespace-pre-wrap break-words">{d.decisionNote}</p>}
          </div>
        )}
      </section>
      <p className="mt-4 text-xs text-muted">
        This process does not affect your legal rights. See the{' '}
        <Link href="/legal/refunds" className="link">
          refund and dispute policy
        </Link>
        .
      </p>
    </div>
  );
}

export default function DisputePage() {
  return (
    <RequireLogin>
      <Case />
    </RequireLogin>
  );
}
