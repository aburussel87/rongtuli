'use client';
import Link from 'next/link';
import { Pill } from '@/components/ui';
import { money } from '@/lib/format';
import type { Profile } from '@/lib/types';

export function CommissionsCard({ p }: { p: Profile }) {
  const c = p.commissions;
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">Commissions</h2>
        {c.open ? <Pill tone="good">Open · {c.slotsLeft} slot{c.slotsLeft === 1 ? '' : 's'}</Pill> : <Pill>Closed</Pill>}
      </div>
      {c.packages.length > 0 ? (
        <ul className="mt-3 divide-y divide-line">
          {c.packages.map((pkg) => (
            <li key={pkg.id} className="flex items-start justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block text-sm font-bold">{pkg.name}</span>
                <span className="block text-xs text-muted">About {Math.max(1, Math.round(pkg.turnaroundDays / 7))} week{pkg.turnaroundDays >= 11 ? 's' : ''}</span>
              </span>
              <span className="shrink-0 text-sm font-bold">from {money(pkg.priceCents)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">No packages yet.</p>
      )}
      {c.open && !p.isMe && (
        <Link href={`/commission/${p.username}`} className={`btn btn-primary mt-2 w-full ${c.slotsLeft === 0 ? 'pointer-events-none opacity-50' : ''}`}>
          {c.slotsLeft === 0 ? 'Slots are full' : 'Request a commission'}
        </Link>
      )}
      {p.isMe && (
        <Link href="/studio/commissions" className="btn btn-soft mt-2 w-full">
          Edit packages
        </Link>
      )}
      <p className="mt-3 text-xs text-muted">Tulio holds your payment until you confirm the finished piece. Two rounds of changes included.</p>
    </section>
  );
}
