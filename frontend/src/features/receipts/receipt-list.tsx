'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Box, Brush, Coins, KeyIcon, Megaphone, Receipt, Star } from '@/components/icons';
import { PageHeader } from '@/components/layout/page-header';
import { Empty, ErrorBox, LoadMore } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { date, money } from '@/lib/format';
import { nextPage } from '@/lib/pagination';
import type { Paginated } from '@/lib/types';
import type { ReceiptKind, ReceiptRow } from './types';

const ICONS: Record<ReceiptKind, typeof Box> = { order: Box, commission: Brush, plan: Star, credits: Coins, promotion: Megaphone, transfer: KeyIcon };

/** Everything paid, sold or handed over, each with its receipt. */
export function ReceiptList() {
  const q = useInfiniteQuery({
    queryKey: ['receipts'],
    queryFn: ({ pageParam }) => get<Paginated<ReceiptRow>>(`/receipts${qs({ page: pageParam, limit: 30 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading) return <PageSkeleton />;
  return (
    <div>
      <PageHeader title="Receipts" note="Every payment, sale and change of owner. Each receipt is made new when you open it." icon={<Receipt size={22} />} />
      <ErrorBox error={q.error} />
      {!q.error && rows.length === 0 && <Empty title="No receipts yet" body="When you pay for something or sell something, its receipt is here." />}
      <ul className="space-y-3">
        {rows.map((r) => {
          const Icon = ICONS[r.kind];
          return (
            <li key={`${r.kind}${r.id}`}>
              <Link href={`/receipts/${r.kind}/${r.id}`} className="card flex min-w-0 items-center gap-4 p-4 transition hover:-translate-y-0.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                  <Icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{r.title}</b>
                  <span className="text-sm text-muted">{date(r.at)}</span>
                </span>
                {r.amountCents !== null && <span className={`shrink-0 font-bold ${r.incoming ? 'text-good' : ''}`}>{`${r.incoming ? '+' : ''}${money(r.amountCents)}`}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <LoadMore query={q} />
    </div>
  );
}
