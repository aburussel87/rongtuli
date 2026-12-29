import Link from 'next/link';
import type { Policy } from './parts';

export const refunds: Policy = {
  title: 'Refunds',
  summary: 'When you get your money back, and when you don’t.',
  body: (
    <>
      <p>Tulio holds your payment until you confirm. If something is wrong, open a case before confirming: once the payment is released, Tulio can’t refund it.</p>
      <h2>Reasons for a refund</h2>
      <ul>
        <li>
          <b>Not as agreed:</b> it is different from the listing or the brief, damaged, or the wrong item.
        </li>
        <li>
          <b>Not delivered:</b> the agreed date passed and the artist doesn’t answer.
        </li>
        <li>
          <b>Breaks the rules:</b> the work is AI-generated without a label, or copied from someone else.
        </li>
      </ul>
      <h2>Not a reason for a refund</h2>
      <ul>
        <li>Changing your mind about a commission after the artist has started.</li>
        <li>Not liking the style, when it matches what was agreed and the artist’s other work.</li>
        <li>Changing your mind about a digital original after you looked at it and accepted it.</li>
      </ul>
      <p>For originals and prints, a seller can offer returns for a change of mind. The listing says if they do and for how long.</p>
      <p>When a digital original is refunded, its ownership goes back to the seller and the buyer’s key stops working.</p>
      <h2>If you can’t agree</h2>
      <p>
        Message each other first. Then either side can open a case from the order or commission page. Read <Link href="/legal/protect">how cases work</Link>.
      </p>
      <p>Buyers who file a chargeback with their bank before using this process may have their account limited.</p>
    </>
  ),
};
