/* Copied from frontend/src/components/layout/site-main.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { isBoxed, sectionOf } from './nav-links';

/**
 * Where a page goes: one full box, at least as tall as the navbar beside it and washed with its
 * section's paint, unless the page brings its own boxes.
 * Each page glides in. Nothing is remounted, so chats and forms keep their state.
 */
export function SiteMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const paint = sectionOf(pathname)?.paint ?? 'var(--color-primary)';
  const ref = useRef<HTMLElement>(null);
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    const within = last.current.startsWith('/messages') && pathname.startsWith('/messages');
    last.current = pathname;
    if (within || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // An open chat covers a phone's screen with a fixed layer, which moving its parent would shift.
    const from = pathname.startsWith('/messages') ? { opacity: 0 } : { opacity: 0, transform: 'translateY(18px)' };
    ref.current?.animate([from, {}], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, [pathname]);
  return (
    <main ref={ref} className={`min-w-0 flex-1 ${isBoxed(pathname) ? 'page-box' : ''}`} style={{ '--paint': paint } as CSSProperties}>
      {children}
    </main>
  );
}
