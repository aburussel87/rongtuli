'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { get } from '@/lib/api';
import { date, money } from '@/lib/format';
import type { Plan } from './types';

/** Across the studio, only when a payment is due or selling is paused. */
export function PlanNotice() {
  const plan = useQuery({ queryKey: ['plan'], queryFn: () => get<Plan>('/plan') }).data;
  if (plan?.status !== 'GRACE' && plan?.status !== 'PAUSED') return null;
  const paused = plan.status === 'PAUSED';
  return (
    <div role="status" className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm ${paused ? 'bg-bad-soft text-bad' : 'bg-warn-soft text-warn'}`}>
      <p className="min-w-0 flex-1 basis-60 font-medium">
        {paused ? 'Your plan is not paid: you can’t upload or take new orders, and works for sale are hidden.' : `Your plan payment of ${money(plan.monthlyCents)} is due. Pay before ${date(plan.until)} to keep selling.`}
      </p>
      <Link href="/studio/plan" className="btn btn-sm bg-surface text-ink">
        See my plan
      </Link>
    </div>
  );
}
