import '../../core/format.dart';
import '../../core/pricing.dart';
import 'policy.dart';

const protect = Policy.priced('Tulio Protect and cases', 'How payments are held, when they are released, and what happens when two people disagree.', _text);

List<Block> _text(Pricing p) => [
      const Words('Every purchase and commission on Tulio is covered. The buyer pays, Tulio holds the money, and the seller gets it once the buyer confirms.'),
      Points([
        'The buyer pays the full price. The seller sees that it is paid and can start.',
        'Tulio holds the money. Neither side can take it out.',
        'The seller sends it and marks it as delivered. A digital original isn’t sent: the seller transfers its ownership and the buyer accepts it.',
        'The buyer confirms that it is what was agreed. The money is released to the seller.',
        'A buyer who says nothing for ${count(p.autoConfirmDays, 'day')} after delivery counts as having confirmed.',
      ], numbered: true),
      Words('Commissions work the same way: one payment, held until the finished piece is confirmed. It is not split into parts. ${p.feeSentence} Both sides see any fee before the buyer pays.'),
      const Heading('When you disagree'),
      const Words('Talk to each other first. If that doesn’t work, either side can open a case at any time before the payment is released.'),
      Points([
        'The money stays held while the case is open.',
        'Both sides have ${count(p.evidenceDays, 'day')} to add evidence: work in progress, proof of delivery, photos of the problem.',
        'Our team reads the order, your messages on Tulio and the evidence, and decides within ${count(p.decisionDays, 'day')} after that.',
        'We release the money to the seller, refund the buyer, or split it between you.',
      ], numbered: true),
      const Words('Only what is on Tulio counts: messages, files and agreements made elsewhere can’t be used as evidence. Tulio’s decision is final on Tulio. This does not affect your legal rights.'),
      const Heading('Deals outside Tulio', 'off-platform'),
      const Words('If you agree, pay or deliver outside Tulio, you do it at your own risk. Tulio can’t hold the money, look at evidence or give a refund, and is not responsible for what happens.'),
      const Words('We warn you in chat when a message looks like it moves the deal elsewhere. Repeatedly trying to do so leads to a warning, then a suspension, then a ban.'),
    ];
