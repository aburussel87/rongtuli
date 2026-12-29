'use client';
import { Skeleton } from '@/components/skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRef } from 'react';
import { PriceTag } from '@/components/price-tag';
import { Busy, ErrorBox } from '@/components/ui';
import { get, post } from '@/lib/api';
import { money, timeAgo } from '@/lib/format';
import { cost, count } from '@/lib/pricing';
import { useToast } from '@/lib/toast';
import { usePricing } from '@/lib/use-pricing';
import type { Credits } from './types';

const REASON: Record<Credits['entries'][number]['reason'], string> = {
  PURCHASE: 'Bought',
  APPLICATION: 'Applied to',
  RETURN: 'Returned: job removed',
  GRANT: 'From Tulio',
};

/** Credits for applying to jobs: how many are left, packs to buy, and where they went. */
export function CreditsCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const pricing = usePricing();
  const q = useQuery({ queryKey: ['credits'], queryFn: () => get<Credits>('/credits') });
  // One id per purchase, kept while retrying, so nothing is bought twice.
  const purchase = useRef<string>(undefined);
  const buy = useMutation({
    mutationFn: (packId: string) => post<Credits>('/credits/buy', { packId, clientId: (purchase.current ??= crypto.randomUUID()) }),
    onSuccess: (c) => {
      purchase.current = undefined;
      qc.setQueryData(['credits'], c);
      void qc.invalidateQueries({ queryKey: ['job'] });
      toast('Credits added', { tone: 'good' });
    },
  });
  if (q.isLoading) return <Skeleton of="panel" />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const { balance, packs, entries } = q.data;
  const perJob = pricing?.creditsPerApplication;
  return (
    <section id="credits" className="card scroll-mt-24 p-5 sm:p-6">
      <h3 className="h2">Job credits</h3>
      <p className="mt-1 text-3xl font-extrabold tracking-tight">{balance}</p>
      <p className="mt-2 text-sm text-ink-2">
        {perJob === 0 ? 'Applying to jobs is free right now, so you don’t need credits.' : `Each application uses ${count(perJob ?? 1, 'credit')}. Credits come back only if Tulio removes the job.`}
      </p>
      {!!perJob && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {packs.map((p) => (
            <button
              key={p.id}
              className="rounded-2xl p-4 text-left ring-1 ring-line transition duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-primary disabled:opacity-55"
              disabled={buy.isPending}
              onClick={() => {
                if (buy.isError && buy.variables !== p.id) purchase.current = undefined;
                buy.mutate(p.id);
              }}
            >
              <Busy on={buy.isPending && buy.variables === p.id}>
                <span>
                  <span className="block text-lg font-extrabold">{count(p.credits, 'credit')}</span>
                  <span className="block text-sm text-muted"><PriceTag cost={cost(p.priceCents, p.compareCents)} show={money} /></span>
                </span>
              </Busy>
            </button>
          ))}
          {!packs.length && <p className="col-span-full text-sm text-muted">No packs are on sale right now.</p>}
        </div>
      )}
      <div className="mt-4 empty:hidden">
        <ErrorBox error={buy.error} />
      </div>
      {entries.length > 0 && (
        <details className="mt-5 border-t border-line pt-4 text-sm">
          <summary className="cursor-pointer font-semibold">History</summary>
          <ul className="mt-3 space-y-2">
            {entries.map((e) => (
              <li key={e.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate text-muted">
                  {REASON[e.reason]}{' '}
                  {e.reason === 'APPLICATION' && e.job && (
                    <Link href={`/jobs/${e.job.id}`} className="link">
                      {e.job.title}
                    </Link>
                  )}{' '}
                  · {timeAgo(e.createdAt)}
                </span>
                <b className={e.delta > 0 ? 'text-good' : ''}>{e.delta > 0 ? `+${e.delta}` : e.delta}</b>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
