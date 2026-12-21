import type { Metadata } from 'next';
import Link from 'next/link';
import { SUPPORT_EMAIL, jsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Help',
  description:
    'Answers about Tulio: what it is, selling your art, fees, commissions, payouts, downloads, AI art and copyright, and signing in.',
  alternates: { canonical: '/help' },
};

// `a` is shown on the page; `text` is the same answer in plain words for search engines.
const FAQ: { q: string; a: React.ReactNode; text: string }[] = [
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
    a: <>Posting is free. Tulio takes 10% when something sells, and 8% on commissions. The fee is shown on every order.</>,
    text: 'Posting is free. Tulio takes 10% when something sells, and 8% on commissions. The fee is shown on every order.',
  },
  {
    q: 'Who owns the copyright to art posted on Tulio?',
    a: <>The artist does. Posting or selling on Tulio never transfers copyright, and Tulio never trains AI on your work.</>,
    text: 'The artist does. Posting or selling on Tulio never transfers copyright, and Tulio never trains AI on your work.',
  },
  {
    q: 'How do I sell my art?',
    a: <>Tap <Link href="/upload">Upload</Link>, add your images and details, and switch on “Original”, “Prints” or “Digital download” under Offer for sale. You'll be asked once to confirm you're 18 or older.</>,
    text: 'Tap Upload, add your images and details, and switch on “Original”, “Prints” or “Digital download” under Offer for sale. You will be asked once to confirm you are 18 or older.',
  },
  {
    q: 'How do commissions work?',
    a: <>Send a request from an artist's profile. They reply with a price and date. Accept to pay a 50% deposit, approve the sketch, then pay the rest to download the final. See the <Link href="/legal/commissions">commission rules</Link>.</>,
    text: "Send a request from an artist's profile. They reply with a price and date. Accept to pay a 50% deposit, approve the sketch, then pay the rest to download the final.",
  },
  {
    q: 'When do I get paid?',
    a: <>Payouts are scheduled when an order is delivered and paid 3 days later. Follow them in <Link href="/studio/payouts">Studio → Payouts</Link>.</>,
    text: 'Payouts are scheduled when an order is delivered and paid 3 days later. Follow them in Studio, under Payouts.',
  },
  {
    q: 'Where is my download?',
    a: <>Open the order in <Link href="/orders">My orders</Link> and tap “Download full-size file”.</>,
    text: 'Open the order in My orders and tap “Download full-size file”.',
  },
  {
    q: "My order hasn't arrived or is damaged",
    a: <>Message the artist first from the order page. If you can't agree, use “Problem with this order?” to open a case. Read the <Link href="/legal/refunds">refund policy</Link>.</>,
    text: 'Message the artist first from the order page. If you cannot agree, use “Problem with this order?” to open a case.',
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

const FAQ_DATA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.text } })),
};

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(FAQ_DATA) }} />
      <h1 className="h1">Help</h1>
      <p className="mt-1 text-muted">
        Quick answers to common questions. Still stuck? Email{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary">
          {SUPPORT_EMAIL}
        </a>
        .
      </p>
      <div className="mt-6 space-y-3">
        {FAQ.map((f) => (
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
