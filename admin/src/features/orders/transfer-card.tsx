'use client';
import { useQuery } from '@tanstack/react-query';
import { PersonLink } from '@/components/admin';
import { ErrorBox } from '@/components/ui';
import { get } from '@/lib/api';
import { dateTime } from '@/lib/format';

export interface OrderTransfer {
  id: string;
  status: 'WAITING' | 'OFFERED' | 'ACCEPTED' | 'RETURNED' | 'CANCELLED';
  artworkId: string;
  offeredAt: string | null;
  acceptedAt: string | null;
  buyerHasKeys: boolean;
  sendAgain: boolean;
}
interface Entry {
  number: number;
  event: string;
  createdAt: string;
  to: { id: string; username: string; displayName: string } | null;
}

const EVENT: Record<string, string> = { CREATED: 'made and locked it', TRANSFERRED: 'became the owner', RETURNED: 'got it back after a refund' };

function where(t: OrderTransfer) {
  if (t.sendAgain) return 'The buyer has new keys, so the seller has to hand it over once more.';
  if (t.status === 'WAITING') return t.buyerHasKeys ? 'Paid. The seller has to hand it over.' : 'Paid. The buyer still has to make their keys.';
  if (t.status === 'OFFERED') return `Handed over ${dateTime(t.offeredAt)}. The buyer has to accept it.`;
  if (t.status === 'ACCEPTED') return `The buyer owns it since ${dateTime(t.acceptedAt)}.`;
  return t.status === 'RETURNED' ? 'Refunded. The seller owns it again.' : 'Cancelled before it changed hands.';
}

/** The ownership side of an order: where it is, and everyone who owned the original. */
export function TransferCard({ transfer: t }: { transfer: OrderTransfer }) {
  const q = useQuery({ queryKey: ['ownership', t.artworkId, t.status], queryFn: () => get<{ records: Entry[] }>(`/artworks/${t.artworkId}/ownership`) });
  return (
    <section className="card p-5 text-sm">
      <h2 className="font-bold">Ownership</h2>
      <p className="mt-1 text-ink-2">{where(t)}</p>
      <ErrorBox error={q.error} />
      <ol className="mt-3 divide-y divide-line">
        {q.data?.records.map((r) => (
          <li key={r.number} className="flex flex-wrap justify-between gap-x-4 py-2">
            <span>
              <PersonLink person={r.to} /> {EVENT[r.event] ?? r.event}
            </span>
            <span className="text-muted">{dateTime(r.createdAt)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">Tulio has no key to the original. Judge a case by the visible copy and what both sides show.</p>
    </section>
  );
}
