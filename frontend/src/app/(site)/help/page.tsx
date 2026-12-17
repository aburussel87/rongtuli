import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Help' };

const FAQ: { q: string; a: React.ReactNode }[] = [
  { q: 'How do I sell my art?', a: <>Tap <Link href="/upload">Upload</Link>, add your images and details, and switch on “Original”, “Prints” or “Digital download” under Offer for sale. You'll be asked once to confirm you're 18 or older.</> },
  { q: 'How do commissions work?', a: <>Send a request from an artist's profile. They reply with a price and date. Accept to pay a 50% deposit, approve the sketch, then pay the rest to download the final. See the <Link href="/legal/commissions">commission rules</Link>.</> },
  { q: 'When do I get paid?', a: <>Payouts are scheduled when an order is delivered and paid 3 days later. Follow them in <Link href="/studio/payouts">Studio → Payouts</Link>.</> },
  { q: 'Where is my download?', a: <>Open the order in <Link href="/orders">My orders</Link> and tap “Download full-size file”.</> },
  { q: "My order hasn't arrived or is damaged", a: <>Message the artist first from the order page. If you can't agree, use “Problem with this order?” to open a case. Read the <Link href="/legal/refunds">refund policy</Link>.</> },
  { q: 'I found AI art or stolen work', a: <>Use the flag button on the artwork, comment or profile. Copyright owners can also follow the <Link href="/legal/copyright">takedown process</Link>.</> },
  { q: 'How do I sign in? Is there a password?', a: <>No passwords. On the <Link href="/login">sign-in page</Link>, choose Continue with Google, or enter your email and we send you a one-time code. The first time, this creates your account.</> },
  { q: 'How do I close my account?', a: <>Go to <Link href="/settings">Settings</Link> and choose Close account.</> },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="h1">Help</h1>
      <p className="mt-1 text-muted">Quick answers to common questions.</p>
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
