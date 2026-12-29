import { count, feeSentence } from '@/lib/pricing';
import type { Policy } from './parts';

export const protect: Policy = {
  title: 'Tulio Protect and cases',
  summary: 'How payments are held, when they are released, and what happens when two people disagree.',
  body: (p) => (
    <>
      <p>Every purchase and commission on Tulio is covered. The buyer pays, Tulio holds the money, and the seller gets it once the buyer confirms.</p>
      <ol>
        <li>The buyer pays the full price. The seller sees that it is paid and can start.</li>
        <li>Tulio holds the money. Neither side can take it out.</li>
        <li>The seller sends it and marks it as delivered. A digital original isn’t sent: the seller transfers its ownership and the buyer accepts it.</li>
        <li>The buyer confirms that it is what was agreed. The money is released to the seller.</li>
        <li>A buyer who says nothing for {count(p.autoConfirmDays, 'day')} after delivery counts as having confirmed.</li>
      </ol>
      <p>
        Commissions work the same way: one payment, held until the finished piece is confirmed. It is not split into parts. {feeSentence(p)} Both sides see any fee before the buyer pays.
      </p>
      <h2>When you disagree</h2>
      <p>Talk to each other first. If that doesn’t work, either side can open a case at any time before the payment is released.</p>
      <ol>
        <li>The money stays held while the case is open.</li>
        <li>Both sides have {count(p.evidenceDays, 'day')} to add evidence: work in progress, proof of delivery, photos of the problem.</li>
        <li>
          Our team reads the order, your messages on Tulio and the evidence, and decides within {count(p.decisionDays, 'day')} after that.
        </li>
        <li>We release the money to the seller, refund the buyer, or split it between you.</li>
      </ol>
      <p>Only what is on Tulio counts: messages, files and agreements made elsewhere can’t be used as evidence. Tulio’s decision is final on Tulio. This does not affect your legal rights.</p>
      <h2 id="off-platform">Deals outside Tulio</h2>
      <p>
        If you agree, pay or deliver outside Tulio, you do it at your own risk. Tulio can’t hold the money, look at evidence or give a refund, and is not responsible for what happens.
      </p>
      <p>We warn you in chat when a message looks like it moves the deal elsewhere. Repeatedly trying to do so leads to a warning, then a suspension, then a ban.</p>
    </>
  ),
};
