import type { ReactNode } from 'react';
import { Announcement } from '@/components/layout/announcement';
import { Header } from '@/components/layout/header';
import { MobileNav } from '@/components/layout/mobile-nav';
import { SideNav } from '@/components/layout/side-nav';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Announcement />
      <Header />
      <div className="mx-auto flex w-full max-w-[1400px] gap-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-16">
        {/* Laptops: always on screen. Phones open the same links from the header's menu button. */}
        <aside className="hidden w-[200px] shrink-0 lg:block">
          <div className="no-scrollbar sticky top-22 max-h-[calc(100dvh-7rem)] overflow-y-auto">
            <SideNav />
          </div>
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <MobileNav />
    </>
  );
}
