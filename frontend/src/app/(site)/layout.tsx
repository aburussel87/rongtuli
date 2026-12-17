import type { ReactNode } from 'react';
import { Announcement } from '@/components/announcement';
import { Header, MobileNav } from '@/components/header';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Announcement />
      <Header />
      <main className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-6 sm:px-6 lg:pb-16">{children}</main>
      <MobileNav />
    </>
  );
}
