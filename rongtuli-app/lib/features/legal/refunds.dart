import 'policy.dart';

const refunds = Policy('Refunds', 'When you get your money back, and when you don’t.', [
  Words('Tulio holds your payment until you confirm. If something is wrong, open a case before confirming: once the payment is released, Tulio can’t refund it.'),
  Heading('Reasons for a refund'),
  Points([
    '**Not as agreed:** it is different from the listing or the brief, damaged, or the wrong item.',
    '**Not delivered:** the agreed date passed and the artist doesn’t answer.',
    '**Breaks the rules:** the work is AI-generated without a label, or copied from someone else.',
  ]),
  Heading('Not a reason for a refund'),
  Points([
    'Changing your mind about a commission after the artist has started.',
    'Not liking the style, when it matches what was agreed and the artist’s other work.',
    'Changing your mind about a digital original after you looked at it and accepted it.',
  ]),
  Words('For originals and prints, a seller can offer returns for a change of mind. The listing says if they do and for how long.'),
  Words('When a digital original is refunded, its ownership goes back to the seller and the buyer’s key stops working.'),
  Heading('If you can’t agree'),
  Words('Message each other first. Then either side can open a case from the order or commission page. Read [how cases work](/legal/protect).'),
  Words('Buyers who file a chargeback with their bank before using this process may have their account limited.'),
]);
