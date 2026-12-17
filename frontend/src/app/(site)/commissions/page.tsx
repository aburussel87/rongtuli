'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { CommissionList } from '@/components/commission-list';
import { PageLoader } from '@/components/ui';
import { useMe } from '@/lib/auth';

function Inner() {
  const { me, loading } = useMe();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !me) router.replace('/login?next=/commissions');
  }, [loading, me, router]);
  if (!me) return <PageLoader />;
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">My commissions</h1>
          <p className="mt-1 text-sm text-muted">Pieces you've asked artists to make for you.</p>
        </div>
        <Link href="/studio/commissions" className="link text-sm">
          Commissions you're making →
        </Link>
      </div>
      <CommissionList role="buyer" />
    </div>
  );
}

export default function CommissionsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Inner />
    </Suspense>
  );
}
