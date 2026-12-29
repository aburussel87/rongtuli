import Link from 'next/link';
import { PriceTag } from '@/components/price-tag';
import { bdTime } from '@/lib/bd-time';
import { money } from '@/lib/money';
import { costOf, count, feeSentence, planPrice, type Charges, type Pricing } from '@/lib/pricing';
import { TBC, Table, type Policy } from './parts';

const day = (p: Pricing, key: keyof Charges) => <PriceTag cost={costOf(p, key)} show={money} unit="a day" />;

export const selling: Policy = {
  title: 'Selling and prices',
  summary: 'What Tulio costs, promoted works and ads, listings, payouts and shipping.',
  body: (p) => (
    <>
      <p>Buying, browsing and following are free, and so are your first {p.freeArtworks} artworks. Here is everything that can cost money.</p>
      <h2 id="plan">Artist plan</h2>
      <p>
        The plan is {planPrice(p)}. It covers your artist page, unlimited uploads, selling and commission tools, Tulio Protect and the jobs board.
      </p>
      <ul>
        {p.isFree && p.freeUntil && <li>Everything on Tulio is free until {bdTime(p.freeUntil)}, Bangladesh time. Nobody owes anything for that time.</li>}
        <li>Without the plan you can have {p.freeArtworks} artworks, shown and for sale. The plan is for more artworks, commissions and job applications.</li>
        <li>The plan is paid once a month, on the same date.</li>
        <li>
          If a payment is missed{p.graceDays > 0 && ` you have ${count(p.graceDays, 'more day', 'more days')}. After that`} you go back to the free plan: you choose, once, the {p.freeArtworks} artworks that stay visible and for sale. The others are hidden, not deleted, and come back when you pay. New commissions are paused. Orders already in progress go on and stay protected.
        </li>
        <li>You can cancel at any time. The plan runs to the end of the month you paid for, which is not refunded.</li>
      </ul>
      <h2 id="fees">Fees on sales</h2>
      <p>{feeSentence(p)} Any fee is shown to the buyer and the seller before the buyer pays.</p>
      <h2 id="promoted">Promoted works and ads</h2>
      <Table
        head={['What', 'Price', 'Where it is shown']}
        rows={[
          ['An artwork', day(p, 'artworkDayCents'), 'Top of search results and category pages, and the feed'],
          ['An artist’s profile', day(p, 'profileDayCents'), 'Top of search results and category pages, and the feed'],
          ['A job post', day(p, 'jobDayCents'), 'Top of the jobs board, and the feed'],
          ['A company’s ad', day(p, 'adDayCents'), 'Feed, Explore and the jobs board'],
        ]}
      />
      <ul>
        <li>Everything paid for carries a “Promoted” tag.</li>
        <li>Promoted art and ad pictures must be made by people. AI-generated work can’t be promoted.</li>
        <li>Tulio can refuse or remove a promotion that breaks the rules, without refunding the days that are left.</li>
        <li>Paying for promotion never changes how a case is decided.</li>
      </ul>
      <h2 id="jobs">Jobs board</h2>
      <ul>
        <li>Posting a job is free.</li>
        <li>
          {p.isFree || !p.creditsPerApplication ? 'Applying is free right now. ' : ''}{p.regular.creditsPerApplication ? `${p.isFree ? 'Normally it' : 'Applying'} uses ${count(p.regular.creditsPerApplication, 'credit')}, bought in packs.` : 'It may later use credits, bought in packs.'} Credits are not refunded, whether or not you are chosen,
          unless Tulio removes the job.
        </li>
        <li>Before applying you see how many artists applied, the budget, how long the job stays open and how many spots are left.</li>
        <li>Choosing an artist makes a normal commission, paid through Tulio Protect. Contact stays on Tulio.</li>
      </ul>
      <h2>Listings and shipping</h2>
      <ul>
        <li>
          <b>Listings:</b> sellers must own the rights to what they sell and describe it accurately: medium, size, edition size, condition and shipping. Real photos only; edition numbers must be honest.
        </li>
        <li>
          <b>Payment:</b> buyers pay at checkout through our payment provider. Tulio never stores full card numbers. <i>This demo runs in test mode and takes no real payments.</i>
        </li>
        <li>
          <b>Getting paid:</b> the money is released when the buyer confirms, or {count(p.autoConfirmDays, 'day')} after delivery if they say nothing. It stays held while a case is open.
        </li>
        <li>
          <b>Shipping:</b> sellers set rates and ship within 7 business days unless the listing says otherwise. Originals must use tracked, insured shipping and sturdy packaging. Buyers pay any import duties and taxes.
        </li>
        <li>
          <b>Digital originals:</b> a digital artwork is sold to one buyer, who becomes its owner. The seller transfers it after the buyer has paid, and Tulio checks the payment. Public previews are small, and watermarked unless the artist prepared their own. <Link href="/learn/ownership">How it works</Link>.
        </li>
        <li>
          <b>Taxes:</b> sellers are responsible for their own taxes. <TBC>[Confirm whether Tulio collects sales tax in your launch country.]</TBC>
        </li>
        <li>
          <b>Not allowed:</b> counterfeit or stolen work, weapons, illegal goods, and anything that breaks the community guidelines.
        </li>
      </ul>
    </>
  ),
};
