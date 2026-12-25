import 'policy.dart';

const refunds = Policy('Refunds', 'When you get your money back, and when you don’t.', [
  Words('Tulio holds your payment until you confirm. If something is wrong, open a case before confirming: once the payment is released, Tulio can’t refund it.'),
  Heading('Reasons for a refund'),
  Points([
    '**Not as agreed:** it is different from the listing or the brief, damaged, or the wrong item.',
    '**Not delivered:** the agreed date passed and the artist doesn’t answer.',
    '**Breaks the rules:** the work is AI-generated or copied from someone else.',
  ]),
  Heading('Not a reason for a refund'),
  Points([
    'Changing your mind about a commission after the artist has started.',
    'Not liking the style, when it matches what was agreed and the artist’s other work.',
    'A digital download you already opened, unless the file is broken or the wrong one.',
  ]),
  Words('For originals and prints, a seller can offer returns for a change of mind. The listing says if they do and for how long.'),
  Heading('If you can’t agree'),
  Words('Message each other first. Then either side can open a case from the order or commission page. Read [how cases work](/legal/protect).'),
  Words('Buyers who file a chargeback with their bank before using this process may have their account limited.'),
]);
