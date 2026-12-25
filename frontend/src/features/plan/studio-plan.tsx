'use client';
import Link from 'next/link';
import { CreditsCard } from './credits-card';
import { PlanCard } from './plan-card';

export function StudioPlan() {
  return (
    <div>
      <h2 className="h2">Plan and credits</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        What uploading and selling on Tulio costs you. Buyers never pay for an account.{' '}
        <Link href="/pricing" className="link">
          See all prices
        </Link>
      </p>
      <div className="mt-5 grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <PlanCard />
        <CreditsCard />
      </div>
    </div>
  );
}
