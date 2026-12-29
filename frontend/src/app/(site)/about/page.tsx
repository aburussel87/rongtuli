import type { Metadata } from 'next';
import Link from 'next/link';
import { feeSentence, planPrice, type Pricing } from '@/lib/pricing';
import { getPricing } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'About',
  description:
    'Tulio is an online marketplace and community for independent artists, based in Bangladesh. Artists share their work, sell paintings, prints and digital originals, and take commissions. AI-generated art is always labelled.',
  alternates: { canonical: '/about' },
};

const points = (p: Pricing) => [
  { t: 'Honest about AI', b: 'AI-generated art is always labelled, and uploads can be checked before they go public.' },
  { t: 'Artists keep their rights', b: 'Posting or selling never transfers copyright, and we never train AI on your work.' },
  { t: 'Fair, simple fees', b: `Buying is free, and so are an artist’s first ${p.freeArtworks} artworks. The artist plan, for everything beyond that, is ${planPrice(p)}. ${feeSentence(p)}` },
  { t: 'Protected payments', b: 'With Tulio Protect we hold the buyer’s payment and release it to the artist when the buyer confirms the piece.' },
];

export default async function AboutPage() {
  const pricing = await getPricing();
  return (
    <div>
      <section className="py-2 sm:p-4">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">About Tulio</p>
        <h1 className="mt-2 font-display text-[2rem] font-bold leading-tight tracking-tight sm:text-5xl">A home for independent artists.</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-2">
          Tulio is an online marketplace and community for independent artists, based in Bangladesh and open to artists and art lovers
          everywhere.
        </p>
        <p className="mt-3 max-w-2xl text-ink-2">
          Artists share their work with people who love it, sell paintings, prints and digital originals, and take commissions, all in one
          place. AI-generated art is always labelled.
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
        {points(pricing).map((p) => (
          <div key={p.t} className="card p-6">
            <h2 className="h2">{p.t}</h2>
            <p className="mt-2 text-ink-2">{p.b}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
