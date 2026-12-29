import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandMark, Wordmark } from '@/components/logo';
import { PaintRibbon } from '@/components/motion/paint-ribbon';

/** Abstract "artworks" for the showcase panel (pure CSS, no image downloads). */
const TILES: { art: string; extra?: ReactNode; r: string; delay: string; place: string }[] = [
  {
    art: 'bg-linear-to-b from-[#262a63] via-[#5546da] to-[#e2698d]',
    extra: <span className="absolute right-4 top-5 h-10 w-10 rounded-full bg-[#f8d778] shadow-[0_0_30px_#f8d778]" />,
    r: '-6deg',
    delay: '0s',
    place: 'left-[6%] top-[6%] w-[38%]',
  },
  {
    art: 'bg-[conic-gradient(at_60%_55%,#e8542e,#f3c24a,#7f6fd0,#3b35d6,#d8505a,#e8542e)]',
    r: '5deg',
    delay: '-2s',
    place: 'right-[6%] top-[12%] w-[36%]',
  },
  {
    art: 'bg-[#f1e6d2]',
    extra: (
      <>
        <span className="absolute right-3 top-6 h-12 w-12 rounded-full bg-[#e3572f]" />
        <span className="absolute -left-4 bottom-4 h-20 w-20 rounded-full bg-[#3a34d4]" />
      </>
    ),
    r: '3deg',
    delay: '-4s',
    place: 'left-[16%] top-[46%] w-[34%]',
  },
  {
    art: 'bg-[repeating-linear-gradient(45deg,#2e7d63_0_18px,#ead9b8_18px_36px)]',
    r: '-4deg',
    delay: '-1s',
    place: 'right-[10%] top-[52%] w-[32%]',
  },
];

export function AuthShowcase() {
  return (
    <section className="relative hidden overflow-hidden rounded-[2rem] bg-night text-white shadow-[var(--shadow-pop)] lg:flex lg:flex-col">
      {/* Glow */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-(--paint-1) opacity-60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-(--paint-3) opacity-40 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:22px_22px]" />

      <PaintRibbon className="[mask-image:linear-gradient(to_bottom,black_50%,transparent_72%)]" />

      <Link href="/" className="relative z-10 flex items-center gap-2.5 p-9 font-display text-xl font-bold tracking-tight">
        <BrandMark size={34} />
        <Wordmark />
      </Link>

      <div className="relative z-10 mx-9 min-h-[340px] flex-1" aria-hidden>
        {TILES.map((t, i) => (
          <div
            key={i}
            className={`absolute aspect-[3/4] overflow-hidden rounded-3xl border-4 border-white/90 shadow-[0_24px_50px_-18px_rgb(0_0_0/0.6)] ${t.place} ${t.art}`}
            style={{ ['--r' as string]: t.r, transform: `rotate(${t.r})`, animation: `float 7s ease-in-out ${t.delay} infinite` }}
          >
            {t.extra}
          </div>
        ))}
        {/* Floating chips */}
        <div className="absolute bottom-[8%] left-[2%] flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2.5 text-sm font-semibold text-night shadow-xl" style={{ animation: 'float 6s ease-in-out -3s infinite' }}>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#fde4e8] text-[#e2698d]">♥</span>
          New sale · Print, A3
        </div>
        <div className="absolute right-[0%] top-[40%] flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2.5 text-sm font-semibold text-night shadow-xl" style={{ animation: 'float 8s ease-in-out -5s infinite' }}>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#e1f3e8] text-[#1f7a49]">✓</span>
          Commission accepted
        </div>
      </div>

      <div className="relative z-10 p-9 pt-6">
        <h2 className="max-w-md font-display text-[42px] font-bold leading-[1.05] tracking-tight">
          Make it. Show it.
          <br />
          <span className="bg-linear-to-r from-(--paint-5) via-(--paint-4) to-(--paint-3) bg-clip-text text-transparent">Sell it.</span>
        </h2>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/70">
          A home for independent artists. Share your work, sell originals and prints, and take commissions from people who love what you make.
        </p>
        <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold text-white/80">
          {['AI art is always labelled', 'Secure checkout', 'Fair, simple fees'].map((t) => (
            <span key={t} className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 backdrop-blur">
              {t}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
