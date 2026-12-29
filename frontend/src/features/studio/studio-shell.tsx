'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Skeleton } from '@/components/skeleton';
import { PageHeader } from '@/components/layout/page-header';
import { Box, Brush, Images, Megaphone, Shield, Studio, Wallet } from '@/components/icons';
import { useSlidingMark } from '@/components/motion/use-sliding-mark';
import { PlanNotice } from '@/features/plan/plan-notice';
import { RequireLogin } from '@/features/auth/require-login';

const LINKS = [
  { href: '/studio', label: 'Dashboard', icon: Studio },
  { href: '/studio/orders', label: 'Orders', icon: Box },
  { href: '/studio/artworks', label: 'Artworks', icon: Images },
  { href: '/studio/commissions', label: 'Commissions', icon: Brush },
  { href: '/studio/payouts', label: 'Payouts', icon: Wallet },
  { href: '/studio/promote', label: 'Promote', icon: Megaphone },
  { href: '/studio/plan', label: 'Plan', icon: Shield },
];

export function StudioShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const active = [...LINKS].reverse().find((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))?.href ?? '/studio';
  const box = useSlidingMark<HTMLDivElement>(active);
  return (
    <RequireLogin
      fallback={
        <>
          <Skeleton of={['header', 'tabs']} />
          <PageSkeleton />
        </>
      }
    >
      <PageHeader
        title="Seller studio"
        note="Your art, sales and commissions."
        action={
          <Link href="/upload" className="btn btn-primary btn-sm">
            Upload art
          </Link>
        }
      />
      <nav aria-label="Studio" className="mb-6">
        {/* One line at every width. Narrow screens: icons, with the name beside the open one. */}
        <div ref={box} className="group/tabs relative flex rounded-full bg-page p-1 ring-1 ring-line min-[1200px]:inline-flex min-[1200px]:gap-1">
          <span aria-hidden className="mark rounded-full bg-ink" />
          {LINKS.map(({ href, label, icon: Icon }) => {
            const on = href === active;
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={on ? 'page' : undefined}
                data-on={on || undefined}
                title={label}
                className={`relative flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-1.5 text-[13px] font-semibold transition max-[1199px]:flex-auto min-[1200px]:px-4 min-[1200px]:text-sm ${on ? 'text-ink group-data-mark/tabs:text-white' : 'text-muted hover:text-ink'}`}
              >
                <Icon size={20} className="shrink-0 min-[1200px]:hidden" />
                <span className={on ? 'max-[359px]:hidden' : 'max-[1199px]:hidden'}>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      <PlanNotice />
      {children}
    </RequireLogin>
  );
}
