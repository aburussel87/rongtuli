import '../../core/format.dart';
import '../../core/pricing.dart';
import 'policy.dart';

const commissions = Policy.priced('Commissions', 'How commissions work, step by step, and what happens if one is cancelled.', _text);

List<Block> _text(Pricing p) => [
      const Words('Artists choose whether they take commissions, how many slots are open, their packages, prices and turnaround. A commission follows these steps:'),
      Points([
        'The buyer sends a request with a brief, references, intended use and an optional budget.',
        'The artist replies within 3 days with a final quote and a date, or declines. Unanswered requests expire after 3 days.',
        'The buyer accepts the quote and pays the full price. Tulio holds the money.',
        'The artist shares a sketch. The buyer approves it or asks for changes (two rounds are included; extra rounds are at the artist’s rate).',
        'The artist delivers the finished piece. The buyer sees a watermarked preview.',
        'The buyer confirms it. The payment is released to the artist, and the buyer gets the full-resolution file.',
        'A buyer who says nothing for ${count(p.autoConfirmDays, 'day')} after delivery counts as having confirmed.',
      ], numbered: true),
      const Heading('Cancellations and refunds'),
      const Rows(['Situation', 'What happens to the payment'], [
        ['The buyer cancels before paying', 'Nothing was charged'],
        ['The buyer changes their mind after paying', 'No refund: the artist has started. The buyer can still agree something with the artist in messages'],
        ['The artist cancels', 'The buyer gets everything back'],
        ['The piece isn’t delivered by the date and the artist doesn’t answer', 'The buyer opens a case and can get a refund'],
        ['The piece isn’t what was agreed', 'The buyer opens a case before confirming; Tulio decides'],
        ['The work is AI-generated or copied', 'The buyer gets everything back, and the artist’s account is reviewed'],
      ]),
      const Words('Not liking the style is not a reason for a refund: look at the artist’s work before you order, and use the sketch to ask for changes.'),
      const Words('Changes to scope after sketch approval, such as a new subject or size, may be charged at the artist’s rate and must be agreed in the messages on Tulio. Paying an artist directly is not allowed, and is not protected.'),
    ];
