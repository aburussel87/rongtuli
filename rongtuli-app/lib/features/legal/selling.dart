import '../../core/bd_time.dart';
import '../../core/format.dart';
import '../../core/pricing.dart';
import 'policy.dart';

const selling = Policy.priced('Selling and prices', 'What Tulio costs, promoted works and ads, listings, payouts and shipping.', _text);

List<Block> _text(Pricing p) {
  final credits = p.usual(Charge.credits).now;
  final applying = [
    if (p.isFree || credits == 0) 'Applying is free right now.',
    credits == 0 ? 'It may later use credits, bought in packs.' : '${p.isFree ? 'Normally it' : 'Applying'} uses ${count(credits, 'credit')}, bought in packs.',
    'Credits are not refunded, whether or not you are chosen, unless Tulio removes the job.',
  ].join(' ');
  final grace = p.graceDays == 0 ? '' : ' you have ${p.graceDays} more ${p.graceDays == 1 ? 'day' : 'days'}. After that';
  return [
    Words('Buying, browsing and following are free, and so are your first ${p.freeArtworks} artworks. Here is everything that can cost money.'),
    const Heading('Artist plan', 'plan'),
    Words('The plan is ${p.planPrice}. It covers your artist page, unlimited uploads, selling and commission tools, Tulio Protect and the jobs board.'),
    Points([
      if (p.isFree && p.freeUntil != null) 'Everything on Tulio is free until ${bdTime(p.freeUntil!)}, Bangladesh time. Nobody owes anything for that time.',
      'Without the plan you can have ${p.freeArtworks} artworks, shown and for sale. The plan is for more artworks, commissions and job applications.',
      'The plan is paid once a month, on the same date.',
      'If a payment is missed$grace you go back to the free plan: you choose, once, the ${p.freeArtworks} artworks that stay visible and for sale. The others are hidden, not deleted, and come back when you pay. New commissions are paused. Orders already in progress go on and stay protected.',
      'You can cancel at any time. The plan runs to the end of the month you paid for, which is not refunded.',
    ]),
    const Heading('Fees on sales', 'fees'),
    Words('${p.feeSentence} Any fee is shown to the buyer and the seller before the buyer pays.'),
    const Heading('Promoted works and ads', 'promoted'),
    Rows(const ['What', 'Price', 'Where it is shown'], [
      ['An artwork', p.cost(Charge.artworkDay), 'Top of search results and category pages, and the feed'],
      ['An artist’s profile', p.cost(Charge.profileDay), 'Top of search results and category pages, and the feed'],
      ['A job post', p.cost(Charge.jobDay), 'Top of the jobs board, and the feed'],
      ['A company’s ad', p.cost(Charge.adDay), 'Feed, Explore and the jobs board'],
    ]),
    const Points([
      'Everything paid for carries a “Promoted” tag.',
      'Promoted art and ad pictures must be made by people. AI-generated work can’t be promoted.',
      'Tulio can refuse or remove a promotion that breaks the rules, without refunding the days that are left.',
      'Paying for promotion never changes how a case is decided.',
    ]),
    const Heading('Jobs board', 'jobs'),
    Points([
      'Posting a job is free.',
      applying,
      'Before applying you see how many artists applied, the budget, how long the job stays open and how many spots are left.',
      'Choosing an artist makes a normal commission, paid through Tulio Protect. Contact stays on Tulio.',
    ]),
    const Heading('Listings and shipping'),
    Points([
      '**Listings:** sellers must own the rights to what they sell and describe it accurately: medium, size, edition size, condition and shipping. Real photos only; edition numbers must be honest.',
      '**Payment:** buyers pay at checkout through our payment provider. Tulio never stores full card numbers. This demo runs in test mode and takes no real payments.',
      '**Getting paid:** the money is released when the buyer confirms, or ${count(p.autoConfirmDays, 'day')} after delivery if they say nothing. It stays held while a case is open.',
      '**Shipping:** sellers set rates and ship within 7 business days unless the listing says otherwise. Originals must use tracked, insured shipping and sturdy packaging. Buyers pay any import duties and taxes.',
      '**Digital originals:** a digital artwork is sold to one buyer, who becomes its owner. The seller transfers it after the buyer has paid, and Tulio checks the payment. Public previews are small, and watermarked unless the artist prepared their own. [How it works](/learn/ownership).',
      '**Taxes:** sellers are responsible for their own taxes. ==[Confirm whether Tulio collects sales tax in your launch country.]==',
      '**Not allowed:** counterfeit or stolen work, weapons, illegal goods, and anything that breaks the community guidelines.',
    ]),
  ];
}
