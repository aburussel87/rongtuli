import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { count, feeSentence, planPrice, type Pricing } from '@/lib/pricing';
import { SUPPORT_EMAIL, getPricing, jsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Help',
  description:
    'Answers about Tulio: what it is, selling your art, fees, commissions, payouts, downloads, AI art and copyright, and signing in.',
  alternates: { canonical: '/help' },
};

// `a` is shown on the page; `text` is the same answer in plain words for search engines.
const faq = (p: Pricing): { q: string; a: React.ReactNode; text: string }[] => [
  {
    q: 'What is Tulio?',
    a: <>Tulio is an online marketplace and community for independent artists, based in Bangladesh and open to artists and art lovers everywhere. Artists share their work, sell originals, prints and digital downloads, and take commissions. Only human-made art is allowed. <Link href="/about">More about Tulio</Link>.</>,
    text: 'Tulio is an online marketplace and community for independent artists, based in Bangladesh and open to artists and art lovers everywhere. Artists share their work, sell originals, prints and digital downloads, and take commissions. Only human-made art is allowed.',
  },
  {
    q: 'Is AI-generated art allowed on Tulio?',
    a: <>No. Every piece on Tulio must be made by the artist who posts it. If you find AI-generated art, report it with the flag button on the artwork.</>,
    text: 'No. Every piece on Tulio must be made by the artist who posts it. If you find AI-generated art, report it with the flag button on the artwork.',
  },
  {
    q: 'How much does Tulio charge artists?',
    a: <>The artist plan is {planPrice(p)}. {feeSentence(p)} See <Link href="/pricing">all prices</Link>.</>,
    text: `The artist plan is ${planPrice(p)}. ${feeSentence(p)}`,
  },
  {
    q: 'Who owns the copyright to art posted on Tulio?',
    a: <>The artist does. Posting or selling on Tulio never transfers copyright, and Tulio never trains AI on your work.</>,
    text: 'The artist does. Posting or selling on Tulio never transfers copyright, and Tulio never trains AI on your work.',
  },
  {
    q: 'How do I sell my art?',
    a: <>Your first {p.freeArtworks} artworks are free; for more you need the <Link href="/pricing">artist plan</Link>. Tap <Link href="/upload">Upload</Link>, add your images and details, and switch on “Original”, “Prints” or “Digital download” under Offer for sale. You'll be asked once to confirm you're 18 or older.</>,
    text: `Your first ${p.freeArtworks} artworks are free; for more you need the artist plan. Tap Upload, add your images and details, and switch on “Original”, “Prints” or “Digital download” under Offer for sale. You will be asked once to confirm you are 18 or older.`,
  },
  {
    q: 'How do commissions work?',
    a: <>Send a request from an artist's profile. They reply with a price and date. Accept and pay, approve the sketch, then confirm the finished piece to get the full file. Tulio holds your payment until you confirm. See the <Link href="/legal/commissions">commission rules</Link>.</>,
    text: "Send a request from an artist's profile. They reply with a price and date. Accept and pay, approve the sketch, then confirm the finished piece to get the full file. Tulio holds your payment until you confirm.",
  },
  {
    q: 'When do I get paid?',
    a: <>When the buyer confirms, or {count(p.autoConfirmDays, 'day')} after delivery if they say nothing. Follow it in <Link href="/studio/payouts">Studio → Payouts</Link>.</>,
    text: `When the buyer confirms, or ${count(p.autoConfirmDays, 'day')} after delivery if they say nothing. Follow it in Studio, under Payouts.`,
  },
  {
    q: 'What is Tulio Protect?',
    a: <>When you buy, Tulio holds your payment and releases it to the artist only when you confirm that everything is as agreed. If it isn’t, open a case and we decide. <Link href="/legal/protect">How it works</Link>.</>,
    text: 'When you buy, Tulio holds your payment and releases it to the artist only when you confirm that everything is as agreed. If it is not, open a case and Tulio decides.',
  },
  {
    q: 'Can I pay or agree a deal outside Tulio?',
    a: <>It is at your own risk. Tulio can’t hold the money, look at evidence or refund you, and repeated attempts can close an account. <Link href="/legal/protect#off-platform">Read why</Link>.</>,
    text: 'It is at your own risk. Tulio cannot hold the money, look at evidence or refund you, and repeated attempts can close an account.',
  },
  {
    q: 'How does the jobs board work?',
    a: <>Post what you need for free on <Link href="/jobs">Jobs</Link>. Artists apply with a price and a date, and the one you choose starts a normal commission, protected like any other.</>,
    text: 'Post what you need for free on the jobs board. Artists apply with a price and a date, and the one you choose starts a normal commission, protected like any other.',
  },
  {
    q: 'Where is my download?',
    a: <>Open the order in <Link href="/orders">My orders</Link> and tap “Download full-size file”.</>,
    text: 'Open the order in My orders and tap “Download full-size file”.',
  },
  {
    q: "My order hasn't arrived or is damaged",
    a: <>Message the artist first from the order page. If you can't agree, open a case before you confirm the order. Read the <Link href="/legal/refunds">refund policy</Link>.</>,
    text: 'Message the artist first from the order page. If you cannot agree, open a case before you confirm the order.',
  },
  {
    q: 'I found AI art or stolen work',
    a: <>Use the flag button on the artwork, comment or profile. Copyright owners can also follow the <Link href="/legal/copyright">takedown process</Link>.</>,
    text: 'Use the flag button on the artwork, comment or profile. Copyright owners can also follow the takedown process.',
  },
  {
    q: 'How do I sign in? Is there a password?',
    a: <>No passwords. On the <Link href="/login">sign-in page</Link>, choose Continue with Google, or enter your email and we send you a one-time code. The first time, this creates your account.</>,
    text: 'No passwords. On the sign-in page, choose Continue with Google, or enter your email and we send you a one-time code. The first time, this creates your account.',
  },
  {
    q: 'How do I contact Tulio support?',
    a: <>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. A person reads every message. For a problem with an order, message the artist first from the order page.</>,
    text: `Email ${SUPPORT_EMAIL}. A person reads every message. For a problem with an order, message the artist first from the order page.`,
  },
  {
    q: 'How do I close my account?',
    a: <>Go to <Link href="/settings">Settings</Link> and choose Close account.</>,
    text: 'Go to Settings and choose Close account.',
  },
];

const faqData = (items: ReturnType<typeof faq>) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.text } })),
});

export default async function HelpPage() {
  const items = faq(await getPricing());
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqData(items)) }} />
      <PageHeader
        title="Help"
        note={
          <>
            Quick answers to common questions. Still stuck? Email{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary">
              {SUPPORT_EMAIL}
            </a>
            .
          </>
        }
      />
      <div className="space-y-3">
        {items.map((f) => (
          <details key={f.q} className="card group p-5 [&_a]:font-semibold [&_a]:text-primary">
            <summary className="cursor-pointer list-none font-bold marker:hidden">
              <span className="flex items-center justify-between gap-3">
                {f.q}
                <span className="text-muted transition group-open:rotate-45">+</span>
              </span>
            </summary>
            <p className="mt-3 text-ink-2">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
