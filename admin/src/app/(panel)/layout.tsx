'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Ambient } from '@/components/layout/ambient';
import { Header } from '@/components/layout/header';
import { mayOpen, sectionOf } from '@/components/layout/nav-links';
import { SideFoot } from '@/components/layout/side-foot';
import { SideNav } from '@/components/layout/side-nav';
import { SidePanel } from '@/components/layout/side-panel';
import { SiteMain } from '@/components/layout/site-main';
import { Empty } from '@/components/ui';
import { useStaff } from '@/lib/auth';

const NoAccess = () => (
  <Empty
    title="You don’t have access to this page"
    body="Ask a super admin to give you access if you need it."
    action={
      <Link href="/" className="btn btn-primary">
        Back to dashboard
      </Link>
    }
  />
);

export default function PanelLayout({ children }: { children: ReactNode }) {
  const { me, loading } = useStaff();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    // A temporary password must be replaced before anything else.
    else if (me?.mustChangePassword) router.replace(`/change-password?next=${encodeURIComponent(pathname)}`);
  }, [loading, me, router, pathname]);
  if (!me || me.mustChangePassword)
    return (
      <div className="mx-auto w-full max-w-[1400px] px-4 pt-6 sm:px-6">
        <PageSkeleton />
      </div>
    );
  const section = sectionOf(pathname);

  return (
    <>
      <Ambient />
      <Header me={me} />
      <div className="mx-auto flex w-full max-w-[1400px] gap-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-6">
        <SidePanel>
          <SideNav />
          <SideFoot />
        </SidePanel>
        <SiteMain>{!section || mayOpen(section, me) ? children : <NoAccess />}</SiteMain>
      </div>
    </>
  );
}
