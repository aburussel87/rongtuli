import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandMark, Wordmark } from '@/components/logo';
import { AuthShowcase } from '@/features/auth/auth-showcase';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      {/* Page backdrop */}
      <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-primary-soft opacity-70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -left-40 h-[460px] w-[460px] rounded-full bg-bad-soft opacity-60 blur-3xl" />

      <div className="relative mx-auto grid min-h-dvh max-w-6xl grid-cols-1 gap-8 p-3 sm:p-6 lg:grid-cols-[1.05fr_1fr] lg:items-stretch lg:gap-10 lg:py-8">
        <AuthShowcase />

        <div className="flex flex-col">
          {/* Phone header */}
          <div className="relative mb-5 overflow-hidden rounded-[1.75rem] bg-night px-5 py-6 text-white lg:hidden">
            <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-(--paint-1) opacity-70 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-20 left-10 h-40 w-40 rounded-full bg-(--paint-3) opacity-50 blur-2xl" />
            <Link href="/" className="relative flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
              <BrandMark size={30} />
              <Wordmark />
            </Link>
            <p className="relative mt-3 text-sm text-white/75">A home for independent artists.</p>
          </div>

          <div className="flex flex-1 items-center justify-center">
            <div className="w-full max-w-[430px] rounded-[2rem] border border-line bg-surface/80 p-6 shadow-[0_30px_80px_-40px_rgb(61_54_216/0.55)] backdrop-blur-xl sm:p-9">
              {children}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-muted">
            <Link href="/help" className="hover:text-ink">
              Help
            </Link>
            <span className="mx-2">·</span>
            <Link href="/legal/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <span className="mx-2">·</span>
            <Link href="/" className="hover:text-ink">
              Back to Tulio
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
