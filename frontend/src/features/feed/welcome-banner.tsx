'use client';
import Link from 'next/link';
import { PaintRibbon } from '@/components/motion/paint-ribbon';

/** What Tulio is, for visitors who are not signed in. The paint follows the mouse. */
export function WelcomeBanner() {
  return (
    <section className="relative isolate overflow-hidden rounded-[var(--radius-card)] bg-night p-6 pb-32 text-white shadow-[var(--shadow-soft)] sm:p-8 sm:pb-8">
      {/* Kept clear of the words: under them on phones, beside them on wider screens. */}
      <PaintRibbon className="-z-10 max-sm:[mask-image:linear-gradient(to_bottom,transparent_58%,black_74%)] sm:[mask-image:linear-gradient(to_right,transparent_48%,black_72%)]" />
      <h1 className="font-display text-[2rem] font-extrabold leading-[1.05] tracking-tight sm:text-[2.75rem]">
        Make it.
        <br />
        Show it.
        <br />
        Sell it.
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-white/80 sm:max-w-[290px]">
        A home for independent artists. Share your work, sell originals and prints, and take commissions from people who love what you make.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/signup" className="btn bg-white text-night hover:scale-105">
          Join Tulio
        </Link>
        <Link href="/explore" className="btn bg-white/15 text-white hover:bg-white/25">
          Explore art
        </Link>
      </div>
    </section>
  );
}
