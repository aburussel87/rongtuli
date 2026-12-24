'use client';
import Link from 'next/link';
import { date } from '@/lib/format';

/** Links to the support cases opened on an order or commission. */
export function SupportCases({ disputes }: { disputes: { id: string; status: string; createdAt: string }[] }) {
  if (disputes.length === 0) return null;
  return (
    <section className="card p-5 text-sm">
      <h2 className="mb-2 font-bold">Support case</h2>
      {disputes.map((d) => (
        <Link key={d.id} href={`/disputes/${d.id}`} className="link block">
          Case opened {date(d.createdAt)} · {d.status.toLowerCase().replace('_', ' ')}
        </Link>
      ))}
    </section>
  );
}
