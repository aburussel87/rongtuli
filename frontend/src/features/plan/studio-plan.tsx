'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api';
import { CreditsCard } from './credits-card';
import { KeepWorks } from './keep-works';
import { PlanCard } from './plan-card';
import type { Plan } from './types';

export function StudioPlan() {
  const plan = useQuery({ queryKey: ['plan'], queryFn: () => get<Plan>('/plan') }).data;
  return (
    <div>
      <h2 className="h2">Plan and credits</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        What uploading and selling on Tulio costs you. Buyers never pay for an account.{' '}
        <Link href="/pricing" className="link">
          See all prices
        </Link>{' '}
        ·{' '}
        <Link href="/receipts" className="link">
          Receipts
        </Link>
      </p>
      <div className="mt-5">{plan?.canChoose && <KeepWorks plan={plan} />}</div>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <PlanCard />
        <CreditsCard />
      </div>
    </div>
  );
}
