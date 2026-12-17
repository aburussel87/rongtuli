'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { RequireLogin } from '@/components/require-login';

const LINKS = [
  { href: '/studio', label: 'Dashboard' },
  { href: '/studio/orders', label: 'Orders' },
  { href: '/studio/artworks', label: 'Artworks' },
  { href: '/studio/commissions', label: 'Commissions' },
  { href: '/studio/payouts', label: 'Payouts' },
];

export default function StudioLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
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
        <select className="field sm:hidden" value={active} onChange={(e) => router.push(e.target.value)} aria-label="Studio section">
          {LINKS.map((l) => (
            <option key={l.href} value={l.href}>
              {l.label}
            </option>
          ))}
        </select>
        <div className="hidden gap-1 rounded-full bg-surface p-1 shadow-[var(--shadow-soft)] sm:inline-flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${l.href === active ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
            >
              {l.label}
            </Link>
          ))}
        </div>
      </nav>
      {children}
    </RequireLogin>
  );
}
