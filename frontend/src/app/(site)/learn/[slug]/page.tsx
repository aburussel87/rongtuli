import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Box, Briefcase, Brush, Check, Home, KeyIcon, Lock, Pencil, Reply, Shield, Star, Truck } from '@/components/icons';
import { PageHeader } from '@/components/layout/page-header';
import { PaintSteps } from '@/components/paint-steps';
import { Prose } from '@/components/prose';
import { questionData, Questions } from '@/components/questions';
import { LEARN_SLUGS, lesson, withDays, type LearnSlug } from '@/features/learn/content';
import { getPricing, jsonLd } from '@/lib/seo';

const ICONS: Record<string, typeof Box> = { box: Box, brush: Brush, check: Check, home: Home, key: KeyIcon, lock: Lock, pencil: Pencil, reply: Reply, shield: Shield, star: Star, truck: Truck };
const TAB_ICONS = { delivery: Truck, ownership: KeyIcon, jobs: Briefcase };
type Props = { params: Promise<{ slug: LearnSlug }> };

export const dynamicParams = false;
export const generateStaticParams = () => LEARN_SLUGS.map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!LEARN_SLUGS.includes(slug)) return {};
  const page = lesson(slug);
  return { title: page.title, description: page.summary, alternates: { canonical: `/learn/${slug}` } };
}

export default async function LearnPage({ params }: Props) {
  const { slug } = await params;
  if (!LEARN_SLUGS.includes(slug)) notFound();
  const page = lesson(slug);
  const TabIcon = TAB_ICONS[slug];
  const pricing = await getPricing();
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(questionData(page.faq)) }} />
      <PageHeader title={page.title} note={page.summary} icon={<TabIcon size={22} />} />
      <nav aria-label="Kind of artwork" className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 py-1 no-scrollbar">
        {LEARN_SLUGS.map((s) => {
          const Icon = TAB_ICONS[s];
          return (
            <Link key={s} href={`/learn/${s}`} aria-current={s === slug ? 'page' : undefined} className={`chip shrink-0 gap-1.5 ${s === slug ? 'chip-on' : ''}`}>
              <Icon size={16} /> {lesson(s).tab}
            </Link>
          );
        })}
      </nav>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card p-5 sm:p-6">
          <h2 className="h2 mb-5">Step by step</h2>
          <PaintSteps steps={page.steps.map((s) => ({ Icon: ICONS[s.icon], title: s.title, text: withDays(s.text, pricing) }))} />
        </section>
        <div className="space-y-6">
          {page.sides.map((side) => (
            <section key={side.title} className="card p-5 sm:p-6">
              <h2 className="h2">{side.title}</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink-2 marker:text-primary">
                {side.points.map((p) => (
                  <li key={p}>
                    <Prose text={p} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <h2 className="h2 mb-4 mt-8">Questions</h2>
      <Questions items={page.faq} />
    </div>
  );
}
