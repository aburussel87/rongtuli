'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { PageLoader } from '@/components/ui';
import { useMe } from '@/lib/auth';

/** Renders children only for signed-in members; sends everyone else to log in and back. */
export function RequireLogin({ children }: { children: ReactNode }) {
  const { me, loading } = useMe();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, me, router, pathname]);
  if (!me) return <PageLoader />;
  return <>{children}</>;
}
