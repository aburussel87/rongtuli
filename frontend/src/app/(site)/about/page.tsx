import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'About' };

const POINTS = [
  { t: 'Made by people', b: 'Every piece is made by the artist who posts it. No AI-generated art, ever.' },
  { t: 'Artists keep their rights', b: 'Posting or selling never transfers copyright, and we never train AI on your work.' },
  { t: 'Fair, simple fees', b: 'Posting is free. We take 10% when something sells (8% on commissions), shown on every order.' },
  { t: 'Safe commissions', b: '50% deposit to start, 50% when the final is ready, with clear refund rules if plans change.' },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <section className="card overflow-hidden p-6 sm:p-10">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">About Rongtuli</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">A home for independent artists.</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-2">
          Share your work with people who love it, sell originals, prints and downloads, and take commissions, all in one place.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/signup" className="btn btn-primary">
            Join free
          </Link>
          <Link href="/explore" className="btn btn-soft">
            Explore art
          </Link>
        </div>
      </section>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {POINTS.map((p) => (
          <div key={p.t} className="card p-6">
            <h2 className="h2">{p.t}</h2>
            <p className="mt-2 text-ink-2">{p.b}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
