import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandMark } from '@/components/brand-mark';

const TILES = [
  'bg-linear-to-b from-[#262a63] via-[#5546da] to-[#e2698d]',
  'bg-[#f1e6d2]',
  'bg-linear-to-b from-[#f8c6d2] from-50% to-[#1e3a55] to-50%',
  'bg-[conic-gradient(at_60%_55%,#e8542e,#f3c24a,#7f6fd0,#3b35d6,#d8505a,#e8542e)]',
  'bg-linear-to-b from-[#e5602e] to-[#f2b33b]',
  'bg-[repeating-linear-gradient(45deg,#2e7d63_0_18px,#ead9b8_18px_36px)]',
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid min-h-dvh max-w-6xl grid-cols-1 items-center gap-8 p-4 sm:p-6 lg:grid-cols-2 lg:gap-14">
      <section className="hidden rounded-[2rem] bg-[#2a2560] p-10 text-white shadow-[var(--shadow-pop)] lg:block">
        <Link href="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <BrandMark size={32} />
          rongtuli
        </Link>
        <div className="mt-8 grid grid-cols-3 gap-4" aria-hidden>
          {TILES.map((t, i) => (
            <div key={i} className={`relative aspect-[3/4] overflow-hidden rounded-2xl shadow-lg ${t} ${i % 3 === 1 ? 'translate-y-6' : ''}`}>
              {i === 0 && <span className="absolute right-3 top-4 h-10 w-10 rounded-full bg-[#f8d778] blur-[1px]" />}
              {i === 1 && (
                <>
                  <span className="absolute right-2 top-5 h-12 w-12 rounded-full bg-[#e3572f]" />
                  <span className="absolute -left-3 bottom-3 h-16 w-16 rounded-full bg-[#3a34d4]" />
                </>
              )}
              {i === 4 && <span className="absolute bottom-6 left-3 h-12 w-12 rounded-full bg-[#fff0cf]" />}
            </div>
          ))}
        </div>
        <h1 className="mt-12 text-4xl font-extrabold leading-tight tracking-tight">Make it. Show it. Sell it.</h1>
        <p className="mt-3 max-w-md text-white/75">
          A home for independent artists. Share your work, sell originals and prints, and take commissions from people who love what you make.
        </p>
      </section>
      <div className="mx-auto w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center gap-2 text-xl font-extrabold tracking-tight lg:hidden">
          <BrandMark size={32} />
          rongtuli
        </Link>
        {children}
      </div>
    </div>
  );
}
