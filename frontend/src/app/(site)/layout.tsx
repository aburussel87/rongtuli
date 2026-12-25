import type { ReactNode } from 'react';
import { Ambient } from '@/components/layout/ambient';
import { Announcement } from '@/components/layout/announcement';
import { FooterLinks } from '@/components/layout/footer-links';
import { Header } from '@/components/layout/header';
import { MobileNav } from '@/components/layout/mobile-nav';
import { SideNav } from '@/components/layout/side-nav';
import { SidePanel } from '@/components/layout/side-panel';
import { SiteMain } from '@/components/layout/site-main';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Ambient />
      <Announcement />
      <Header />
      <div className="mx-auto flex w-full max-w-[1400px] gap-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-6">
        <SidePanel>
          <SideNav />
          <FooterLinks className="mt-auto px-2 pb-1.5" />
        </SidePanel>
        <SiteMain>{children}</SiteMain>
      </div>
      <MobileNav />
    </>
  );
}
