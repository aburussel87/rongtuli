'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { get } from '@/lib/api';
import { date, money } from '@/lib/format';
import type { Plan } from './types';

/** Across the studio, when a payment is due or the free plan hides artworks. */
export function PlanNotice() {
  const plan = useQuery({ queryKey: ['plan'], queryFn: () => get<Plan>('/plan') }).data;
  if (!plan || (plan.status !== 'GRACE' && !plan.canChoose && !plan.hidden)) return null;
  const urgent = plan.canChoose;
  const text = plan.canChoose
    ? `Your plan ended. Choose the ${plan.freeArtworks} artworks that stay visible and for sale.`
    : plan.hidden
      ? `You are on the free plan: ${plan.hidden} of your artworks ${plan.hidden === 1 ? 'is' : 'are'} hidden. Pay for the artist plan to show them all.`
      : `Your plan payment of ${money(plan.monthlyCents)} is due. Pay before ${date(plan.until)} to keep all your artworks shown.`;
  return (
    <div role="status" className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm ${urgent ? 'bg-bad-soft text-bad' : 'bg-warn-soft text-warn'}`}>
      <p className="min-w-0 flex-1 basis-60 font-medium">{text}</p>
      <Link href="/studio/plan" className="btn btn-sm bg-surface text-ink">
        {plan.canChoose ? 'Choose' : 'See my plan'}
      </Link>
    </div>
  );
}
