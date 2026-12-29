'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { get } from '@/lib/api';
import { date } from '@/lib/format';
import type { Person } from '@/lib/types';

interface Entry {
  number: number;
  event: 'CREATED' | 'TRANSFERRED' | 'RETURNED';
  from: Person | null;
  to: Person | null;
  createdAt: string;
}
const SAYS = { CREATED: 'made and locked it', TRANSFERRED: 'became the owner', RETURNED: 'got it back after a refund' };

/** Everyone who owned the original. Only its artist and its owners see this. */
export function OwnershipHistory({ artworkId }: { artworkId: string }) {
  const q = useQuery({ queryKey: ['ownership', artworkId], queryFn: () => get<{ records: Entry[] }>(`/artworks/${artworkId}/ownership`), retry: false });
  if (!q.data?.records.length) return null;
  const last = q.data.records.length - 1;
  return (
    <section className="mt-6">
      <h2 className="text-sm font-bold">Who owned it</h2>
      <ol className="mt-2">
        {q.data.records.map((r, i) => (
          <li key={r.number} className="relative flex gap-3 pb-3 text-sm last:pb-0">
            {i < last && <span className="absolute left-[5px] top-3 h-full w-px bg-line" aria-hidden />}
            <span className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${i === last ? 'bg-primary' : 'bg-line'}`} aria-hidden />
            <p className="min-w-0">
              {r.to ? (
                <Link href={`/@${r.to.username}`} className="font-semibold hover:underline">
                  {r.to.displayName}
                </Link>
              ) : (
                <b>A former member</b>
              )}{' '}
              {SAYS[r.event]}
              <span className="block text-xs text-muted">{date(r.createdAt)}</span>
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-muted">Only the artist and the owners see these names.</p>
    </section>
  );
}
