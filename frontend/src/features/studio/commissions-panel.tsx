'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Avatar } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { patch } from '@/lib/api';
import { money, timeAgo } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { StudioSummary } from './types';

/** The open/closed switch and the requests waiting for a reply. */
export function CommissionsPanel({ d }: { d: StudioSummary }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { gate, dialog } = useAdultGate();
  const toggle = useMutation({
    mutationFn: (open: boolean) => patch('/me/profile', { commissionsOpen: open }),
    onSuccess: (_d, open) => {
      toast(open ? 'You are now open for commissions' : 'Commissions closed', { tone: 'good' });
      void qc.invalidateQueries({ queryKey: ['studio'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="h2">Commissions</h2>
          <p className="text-sm text-muted">
            {d.commissions.inProgress} in progress · {d.commissions.slotsOpen} of {d.commissions.slots} slots open
          </p>
        </div>
        <label className="relative inline-flex cursor-pointer items-center" title="Taking commissions">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={d.commissions.open}
            disabled={toggle.isPending}
            onChange={(e) => {
              const open = e.target.checked;
              if (open) gate(() => toggle.mutate(true));
              else toggle.mutate(false);
            }}
            aria-label="Taking commissions"
          />
          <span className="h-7 w-12 rounded-full bg-line transition peer-checked:bg-good peer-focus-visible:ring-2 peer-focus-visible:ring-primary" />
          <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
        </label>
      </div>
      <p className="mt-1 text-xs font-semibold">{d.commissions.open ? <span className="text-good">Taking commissions</span> : <span className="text-muted">Closed to new requests</span>}</p>

      <h3 className="mb-2 mt-5 text-sm font-bold">
        New requests {d.newCommissionRequests > 0 && <span className="pill ml-1 bg-warn-soft text-warn">{d.newCommissionRequests}</span>}
      </h3>
      {d.commissionRequests.length === 0 ? (
        <p className="text-sm text-muted">No requests waiting.</p>
      ) : (
        <ul className="space-y-2">
          {d.commissionRequests.map((c) => (
            <li key={c.id}>
              <Link href={`/commissions/${c.id}`} className="flex min-w-0 items-center gap-3 rounded-2xl p-2 transition hover:bg-surface-2">
                {c.buyer && <Avatar name={c.buyer.displayName} username={c.buyer.username} url={c.buyer.avatarUrl} size={36} />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{c.title}</p>
                  <p className="truncate text-xs text-muted">
                    {c.buyer?.displayName} · {c.budgetCents ? `budget ${money(c.budgetCents)}` : `from ${money(c.startingPriceCents)}`} · {timeAgo(c.createdAt)}
                  </p>
                </div>
                <span className={`pill shrink-0 ${c.status === 'REQUESTED' ? 'bg-warn-soft text-warn' : 'bg-primary-soft text-primary'}`}>{c.status === 'REQUESTED' ? 'Reply' : 'Quoted'}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/studio/commissions" className="btn btn-soft btn-sm mt-4 w-full">
        Packages and all commissions
      </Link>
      {dialog}
    </section>
  );
}
