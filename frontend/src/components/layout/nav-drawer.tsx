'use client';
import { useCounts } from '@/lib/use-counts';
import { Drawer } from './drawer';
import { FooterLinks } from './footer-links';
import { SideNav } from './side-nav';

/** The site's links on a phone. Messages live inside the folded menu, so their count shows on its button. */
export function NavDrawer() {
  return (
    <Drawer count={useCounts()?.messages}>
      {(open, close) => (
        <>
          <SideNav onNavigate={close} className={open ? 'deal-in' : ''} />
          <FooterLinks className="mt-auto px-3" />
        </>
      )}
    </Drawer>
  );
}
