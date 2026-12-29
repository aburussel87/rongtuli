import { count } from '@/lib/pricing';
import { Table, type Policy } from './parts';

export const commissions: Policy = {
  title: 'Commissions',
  summary: 'How commissions work, step by step, and what happens if one is cancelled.',
  body: (p) => (
    <>
      <p>Artists choose whether they take commissions, how many slots are open, their packages, prices and turnaround. A commission follows these steps:</p>
      <ol>
        <li>The buyer sends a request with a brief, references, intended use and an optional budget.</li>
        <li>The artist replies within 3 days with a final quote and a date, or declines. Unanswered requests expire after 3 days.</li>
        <li>The buyer accepts the quote and pays the full price. Tulio holds the money.</li>
        <li>The artist shares a sketch. The buyer approves it or asks for changes (two rounds are included; extra rounds are at the artist’s rate).</li>
        <li>A hard copy: the artist sends it to the buyer’s address and marks it as arrived. A digital original: the artist hands in the locked original, the buyer sees a small watermarked copy, and the ownership is transferred to the buyer.</li>
        <li>The buyer confirms it. The payment is released to the artist.</li>
        <li>A buyer who says nothing for {count(p.autoConfirmDays, 'day')} after delivery counts as having confirmed.</li>
      </ol>
      <h2>The time frame</h2>
      <p>The artist names the day the buyer will have the piece. For a hard copy the days for delivery come off, and what is left is the time to work. The time starts when the buyer pays and stands still while the buyer looks at a sketch.</p>
      <p>An artist who needs longer can ask the buyer for more time, up to 3 times. The buyer decides. If the buyer agrees, both dates move.</p>
      <p>If the piece isn’t handed in or sent when the time is over, the commission is marked as not finished. For 3 days the buyer can still give more time, and either side can open a case. If nobody does, the buyer gets everything back.</p>
      <p>Artists earn 100 experience points for each finished commission and 25 more for being on time. They lose 50 when paid work isn’t finished, or when all the money goes back after a case. The points are shown on their profile.</p>
      <h2>Cancellations and refunds</h2>
      <Table
        head={['Situation', 'What happens to the payment']}
        rows={[
          ['The buyer cancels before paying', 'Nothing was charged'],
          ['The buyer changes their mind after paying', 'No refund: the artist has started. The buyer can still agree something with the artist in messages'],
          ['The artist cancels', 'The buyer gets everything back'],
          ['The piece isn’t finished when the time is over', 'The buyer gets everything back after 3 days, unless they give more time or there is a case'],
          ['A hard copy was sent but doesn’t arrive', 'The buyer opens a case and can get a refund'],
          ['The piece isn’t what was agreed', 'The buyer opens a case before confirming; Tulio decides'],
          ['The work is AI-generated or copied', 'The buyer gets everything back, and the artist’s account is reviewed'],
        ]}
      />
      <p>Not liking the style is not a reason for a refund: look at the artist’s work before you order, and use the sketch to ask for changes.</p>
      <p>
        Changes to scope after sketch approval, such as a new subject or size, may be charged at the artist’s rate and must be agreed in the messages on Tulio. Paying an artist directly is not allowed, and is not protected.
      </p>
    </>
  ),
};
