/* Copied from frontend/src/components/layout/drawer.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Close, Menu } from '@/components/icons';
import { CountBadge } from './count-badge';
import { Logo } from './logo';

/** Phones and small tablets: a menu button that slides the left navbar in and folds it away again. */
export function Drawer({ count, children }: { count?: number; children: (open: boolean, close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const trigger = button.current;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    // Rotating or widening to laptop size shows the fixed sidebar instead, so let go of the page.
    const laptop = window.matchMedia('(min-width: 64rem)');
    const onResize = () => laptop.matches && setOpen(false);
    document.addEventListener('keydown', onKey);
    laptop.addEventListener('change', onResize);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.querySelector<HTMLElement>('button')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      laptop.removeEventListener('change', onResize);
      document.body.style.overflow = overflow;
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open menu"
        className="relative -ml-2 shrink-0 rounded-full p-2 text-ink hover:bg-surface-2 lg:hidden"
      >
        <Menu />
        <CountBadge n={count} />
      </button>
      {/* Rendered into <body>: the blurred header would otherwise box the drawer in. */}
      {mounted &&
        createPortal(
          <div inert={!open} className={`fixed inset-0 z-50 overflow-hidden lg:hidden ${open ? '' : 'pointer-events-none'}`}>
            <div onClick={close} aria-hidden className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`} />
            <div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className={`absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-4 overflow-y-auto rounded-r-[1.75rem] bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-pop)] transition-[translate,visibility] duration-200 ease-out motion-reduce:transition-none ${
                open ? 'visible translate-x-0' : 'invisible -translate-x-full'
              }`}
            >
              <div className="flex items-center justify-between">
                <Logo full />
                <button type="button" onClick={close} aria-label="Close menu" className="rounded-full p-2 text-muted hover:bg-surface-2">
                  <Close />
                </button>
              </div>
              {children(open, close)}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
