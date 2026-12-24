'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Box, Brush, Images, Studio, Wallet } from '@/components/icons';
import { RequireLogin } from '@/features/auth/require-login';

const LINKS = [
  { href: '/studio', label: 'Dashboard', icon: Studio },
  { href: '/studio/orders', label: 'Orders', icon: Box },
  { href: '/studio/artworks', label: 'Artworks', icon: Images },
  { href: '/studio/commissions', label: 'Commissions', icon: Brush },
  { href: '/studio/payouts', label: 'Payouts', icon: Wallet },
];

export function StudioShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const active = [...LINKS].reverse().find((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))?.href ?? '/studio';
  return (
    <RequireLogin>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Your studio</p>
        <Link href="/upload" className="btn btn-primary btn-sm">
          Upload art
        </Link>
      </div>
      <nav aria-label="Studio" className="mb-6">
        {/* One line at every width. Phones: icons, with the name beside the open one. */}
        <div className="flex rounded-full bg-surface p-1 shadow-[var(--shadow-soft)] sm:inline-flex sm:gap-1">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const on = href === active;
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={on ? 'page' : undefined}
                title={label}
                className={`flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[13px] font-semibold transition max-sm:flex-auto sm:px-4 sm:text-sm ${on ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
              >
                <Icon size={20} className="shrink-0 sm:hidden" />
                <span className={on ? '' : 'max-sm:hidden'}>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      {children}
    </RequireLogin>
  );
}
