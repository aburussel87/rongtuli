'use client';
import Link from 'next/link';

/** What Tulio is, for visitors who are not signed in. */
export function WelcomeBanner() {
  return (
    <section className="card overflow-hidden bg-[#2a2560] p-6 text-white">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Make it. Show it. Sell it.</h1>
      <p className="mt-2 max-w-md text-sm text-white/80">
        A home for independent artists. Share your work, sell originals and prints, and take commissions from people who love what you make.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/signup" className="btn btn-primary">
          Join Tulio
        </Link>
        <Link href="/explore" className="btn bg-white/10 text-white hover:bg-white/20">
          Explore art
        </Link>
      </div>
    </section>
  );
}
