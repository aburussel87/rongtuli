import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LEGAL } from '@/lib/legal';
import { getPricing } from '@/lib/seo';

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(LEGAL).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = LEGAL[slug];
  return page ? { title: page.title, description: page.summary, alternates: { canonical: `/legal/${slug}` } } : {};
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = LEGAL[slug];
  if (!page) notFound();
  const body = typeof page.body === 'function' ? page.body(await getPricing()) : page.body;
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <nav aria-label="Policies" className="min-w-0">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">Policies</p>
        <ul className="flex gap-1 overflow-x-auto pb-2 no-scrollbar lg:flex-col lg:overflow-visible">
          {Object.entries(LEGAL).map(([s, p]) => (
            <li key={s} className="shrink-0">
              <Link
                href={`/legal/${s}`}
                className={`block rounded-full px-3 py-1.5 text-sm font-semibold lg:rounded-xl ${s === slug ? 'bg-ink text-white' : 'text-muted hover:bg-surface-2 hover:text-ink'}`}
              >
                {p.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Tulio policy</p>
        <h1 className="h1 mt-1">{page.title}</h1>
        <p className="mt-2 text-muted">{page.summary}</p>
        <div className="prose-doc mt-6">{body}</div>
        <p className="mt-10 border-t border-line pt-4 text-xs text-muted">
          Draft policy. Highlighted items are still to be confirmed before launch. This is not legal advice.
        </p>
      </article>
    </div>
  );
}
