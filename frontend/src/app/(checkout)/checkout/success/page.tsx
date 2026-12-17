'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Check } from '@/components/icons';
import { PageLoader } from '@/components/ui';

function Success() {
  const orders = (useSearchParams().get('orders') ?? '')
    .split(',')
    .map((s) => s.split(':'))
    .filter(([id, n]) => /^[0-9a-f-]{36}$/i.test(id ?? '') && /^\d+$/.test(n ?? ''));
  return (
    <div className="card mx-auto mt-6 max-w-lg p-8 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-good-soft text-good">
        <Check size={28} />
      </span>
      <h1 className="h1 mt-4">Thank you!</h1>
      <p className="mt-2 text-ink-2">Your order is placed and the artist has been told. We've emailed you a receipt.</p>
      <ul className="mt-5 space-y-2">
        {orders.map(([id, n]) => (
          <li key={id}>
            <Link href={`/orders/${id}`} className="btn btn-soft w-full">
              View order #{n}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link href="/orders" className="btn btn-primary">
          All my orders
        </Link>
        <Link href="/explore" className="btn btn-ghost">
          Keep exploring
        </Link>
      </div>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Success />
    </Suspense>
  );
}
