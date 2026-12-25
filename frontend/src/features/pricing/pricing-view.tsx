import Link from 'next/link';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { INCLUDED } from '@/features/plan/included';
import { PriceTag } from '@/components/price-tag';
import { money } from '@/lib/money';
import { count, feeSentence, percent, type Pricing } from '@/lib/pricing';
import { FreeBanner } from './free-banner';
import { PriceCard } from './price-card';

const planNote = (p: Pricing) => {
  if (!p.regular.monthlyCents) return 'Everything below is free for every artist right now.';
  return p.isFree ? 'You pay nothing until the free period ends.' : 'Needed to upload and sell. Paid month by month. Cancel whenever you like.';
};

/** Everything that can cost money on Tulio, for anyone to read. Prices come from the admin panel. */
export function PricingView({ prices: p }: { prices: Pricing }) {
  const { isFree, regular } = p;
  const day = (cents: number) => <PriceTag usual={cents && money(cents)} unit="a day" isFree={isFree} />;
  const extras: [string, ReactNode, string][] = [
    ['Promote an artwork', day(p.regular.artworkDayCents), 'Shown first in fitting searches and categories, and in the feed'],
    ['Promote your profile', day(p.regular.profileDayCents), 'Shown first in fitting searches and categories, and in the feed'],
    ['Promote a job', day(p.regular.jobDayCents), 'Shown at the top of the jobs board and in the feed'],
    ['Company ad', day(p.regular.adDayCents), 'Shown in the feed, Explore and the jobs board after we check it'],
    ['Apply to a job', <PriceTag key="credits" usual={regular.creditsPerApplication && count(regular.creditsPerApplication, 'credit')} isFree={isFree} />, 'Posting a job is always free'],
  ];
  const fees = ([['Tulio Protect fee', regular.protectFeeBps], ['Payment provider’s fee', regular.paymentFeeBps]] as const).filter(([, bps]) => bps > 0);
  return (
    <>
      <PageHeader title="Pricing" note="What Tulio costs. All prices are in Bangladeshi taka." />
      <FreeBanner prices={p} />
      <div className="grid gap-5 md:grid-cols-2">
        <PriceCard
          name="Artist plan"
          strong
          price={<PriceTag usual={regular.monthlyCents && money(regular.monthlyCents)} unit="a month" isFree={isFree} />}
          note={planNote(p)}
          includes={INCLUDED}
          action={
            <Link href="/studio/plan" className="btn btn-primary w-full">
              See my plan
            </Link>
          }
        />
        <PriceCard
          name="Buyers"
          price="Free"
          note="An account costs nothing. You only pay for the art you buy."
          includes={['Browse, follow, like and save', 'Buy originals, prints and downloads', 'Ask an artist for a commission', 'Post jobs for artists', 'Your payment is held until you confirm']}
          action={
            <Link href="/explore" className="btn btn-ghost w-full">
              Explore art
            </Link>
          }
        />
      </div>
      <h2 className="h2 mt-9">Fees on sales</h2>
      <p className="mt-1 text-sm text-ink-2">{feeSentence(p)} Any fee is shown before the buyer pays.</p>
      {fees.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-2xl px-4 ring-1 ring-line sm:px-5">
          {fees.map(([name, bps]) => (
            <li key={name} className="flex items-center justify-between gap-4 py-3.5">
              <span className="font-semibold">{name}</span>
              <b className="shrink-0 text-right">
                <PriceTag usual={percent(bps)} isFree={isFree} />
              </b>
            </li>
          ))}
        </ul>
      )}
      <h2 className="h2 mt-9">Optional extras</h2>
      <ul className="mt-3 divide-y divide-line rounded-2xl px-4 ring-1 ring-line sm:px-5">
        {extras.map(([name, price, where]) => (
          <li key={name} className="flex items-center justify-between gap-4 py-3.5">
            <span className="min-w-0">
              <span className="block font-semibold">{name}</span>
              <span className="block text-sm text-muted">{where}</span>
            </span>
            <b className="shrink-0 text-right">{price}</b>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">
        Read the full{' '}
        <Link href="/legal/selling" className="link">
          selling rules
        </Link>{' '}
        and how{' '}
        <Link href="/legal/protect" className="link">
          Tulio Protect
        </Link>{' '}
        works.
      </p>
    </>
  );
}
