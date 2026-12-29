'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { useMe } from '@/lib/auth';
import { CommissionList } from './commission-list';

export function MyCommissions() {
  const { me, loading } = useMe();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !me) router.replace('/login?next=/commissions');
  }, [loading, me, router]);
  if (!me) return <PageSkeleton />;
  return (
    <div>
      <PageHeader
        title="My commissions"
        note="Pieces you've asked artists to make for you."
        action={
          <Link href="/studio/commissions" className="link text-sm">
            Commissions you&apos;re making →
          </Link>
        }
      />
      <CommissionList role="buyer" />
    </div>
  );
}
