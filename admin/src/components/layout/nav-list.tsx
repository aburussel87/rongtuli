/* Copied from frontend/src/components/layout/nav-list.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import Link from 'next/link';
import type { ComponentType, CSSProperties } from 'react';
import { useSlidingMark } from '@/components/motion/use-sliding-mark';

export type NavItem = {
  href: string;
  /** Where it leads for now, if not to `href`: the login page, say. */
  to?: string;
  label: string;
  Icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  /** Its paint. Dark enough for white text on top. */
  paint: string;
  count?: number;
  /** Set off from the links above it by a gap. */
  apart?: boolean;
};

/** Links with a pill of paint behind the open one. `dense` fits long lists. */
export function NavList({ label, items, current, dense = false, onNavigate, className = '' }: {
  label: string;
  items: NavItem[];
  current?: { href: string; paint: string };
  dense?: boolean;
  onNavigate?: () => void;
  className?: string;
}) {
  const box = useSlidingMark<HTMLElement>(current?.href);
  return (
    <nav ref={box} aria-label={label} className={`group/nav relative ${dense ? 'space-y-0.5' : 'space-y-1'} ${className}`} style={{ '--paint': current?.paint } as CSSProperties}>
      {/* One pill of paint glides to the open page and takes on its colour. */}
      <span aria-hidden className="mark [--mark-ease:var(--spring)] rounded-2xl bg-(--paint) shadow-[0_12px_24px_-12px_var(--paint)]" />
      {items.map(({ href, to, label, Icon, paint, count: n, apart }, i) => {
        const on = href === current?.href;
        return (
          <Link
            key={href}
            href={to ?? href}
            onClick={onNavigate}
            aria-current={on ? 'page' : undefined}
            data-on={on || undefined}
            style={{ '--paint': paint, '--i': i } as CSSProperties}
            className={`paint group relative flex items-center rounded-2xl px-2 transition-colors duration-300 active:scale-[.97] ${dense ? 'h-10 gap-2.5 text-sm' : 'h-12 gap-3 text-[15px]'} ${apart ? 'mt-3' : ''} ${
              on ? 'font-semibold text-(--tint) group-data-mark/nav:text-white' : 'font-medium text-ink-2 hover:text-(--tint)'
            }`}
          >
            <span
              className={`grid ${dense ? 'size-7' : 'size-8'} shrink-0 place-items-center rounded-xl transition duration-300 ease-[var(--spring)] group-hover:scale-110 group-hover:-rotate-8 ${
                on
                  ? 'bg-(--paint)/12 group-data-mark/nav:bg-white/20'
                  : 'bg-(--tint)/12 text-(--tint) group-hover:bg-(--paint) group-hover:text-white'
              }`}
            >
              <Icon size={dense ? 16 : 18} strokeWidth={2} />
            </span>
            <span className={`min-w-0 flex-1 truncate transition-transform duration-300 ease-[var(--glide)] ${on ? '' : 'group-hover:translate-x-1'}`}>{label}</span>
            {!!n && (
              <span key={n} className={`grid h-5 min-w-5 animate-pop place-items-center rounded-full px-1.5 text-[11px] font-bold ${on ? 'bg-white text-night' : 'bg-[#d0361a] text-white'}`}>
                {n > 99 ? '99+' : n}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
