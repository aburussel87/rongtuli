import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/bd_time.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/pricing.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../plan/check_list.dart';
import '../plan/data.dart';

/// Everything that can cost money on Tulio, for anyone to read. Prices come from the admin panel.
class PricingPage extends ConsumerWidget {
  const PricingPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => PageBody.of(
        onRefresh: () => ref.refresh(pricingProvider.future),
        child: Stacked(gap: 0, [
          const PageHeader(title: 'Pricing', note: 'What Tulio costs. All prices are in Bangladeshi taka.'),
          Loaded(ref.watch(pricingProvider), loader: const Skeleton(Shape.panels), retry: () => ref.invalidate(pricingProvider), builder: (Pricing p) => _prices(context, p)),
        ]),
      );

  Widget _prices(BuildContext context, Pricing p) {
    final c = context.c;
    final (free, usual) = (p.isFree, p.usual(Charge.monthly).now);
    final cards = [
      _card(
        context,
        'Free plan',
        null,
        free || usual == 0 ? 'Everyone has the full artist plan right now.' : 'For artists who are starting out. No end date.',
        ['Up to ${p.freeArtworks} artworks, shown and for sale', 'Your artist page', 'Tulio Protect on every sale', 'If a paid plan ends, you choose which ones stay'],
        Button('Upload art', kind: Btn.ghost, wide: true, onTap: () => context.open('/upload')),
      ),
      _card(
        context,
        'Artist plan',
        p.cost(Charge.monthly),
        usual == 0 ? 'Everything below is free for every artist right now.' : (free ? 'You pay nothing until the free period ends.' : 'Unlimited artworks, commissions and jobs. Paid month by month. Cancel whenever you like.'),
        included,
        Button('See my plan', wide: true, onTap: () => context.open('/studio/plan')),
      ),
      _card(
        context,
        'Buyers',
        null,
        'An account costs nothing. You only pay for the art you buy.',
        const ['Browse, follow, like and save', 'Buy paintings, prints and digital originals', 'Ask an artist for a commission', 'Post jobs for artists', 'Your payment is held until you confirm'],
        Button('Explore art', kind: Btn.ghost, wide: true, onTap: () => context.open('/explore')),
      ),
    ];
    final fees = [('Tulio Protect fee', p.cost(Charge.protectFee)), ('Payment provider’s fee', p.cost(Charge.paymentFee))].where((f) => f.$2.now > 0 || f.$2.was > 0);
    Widget day(Charge charge) => PriceTag(p.cost(charge), show: money, unit: 'a day', weight: 700);
    return Stacked(gap: 12, [
      if (_freeTime(p) case final text?) Padding(padding: const EdgeInsets.only(bottom: 8), child: Note(text, tone: Tone.good, title: free ? 'Everything is free right now' : 'A free period is coming')),
      Grid(columns: context.hasRail ? 3 : (context.isMedium ? 2 : 1), gap: 20, children: cards),
      const SizedBox(height: 12),
      Text('Fees on sales', style: context.title(20)),
      Text('${p.feeSentence} Any fee is shown before the buyer pays.', style: context.text(14, colour: c.ink2)),
      if (fees.isNotEmpty) _list(context, [for (final (name, fee) in fees) (name, null, PriceTag(fee, show: percent, weight: 700))]),
      const SizedBox(height: 12),
      Text('Optional extras', style: context.title(20)),
      _list(context, [
        ('Promote an artwork', 'Shown first in fitting searches and categories, and in the feed', day(Charge.artworkDay)),
        ('Promote your profile', 'Shown first in fitting searches and categories, and in the feed', day(Charge.profileDay)),
        ('Promote a job', 'Shown at the top of the jobs board and in the feed', day(Charge.jobDay)),
        ('Company ad', 'Shown in the feed, Explore and the jobs board after we check it', day(Charge.adDay)),
        ('Apply to a job', 'Posting a job is always free', PriceTag(p.cost(Charge.credits), show: (n) => count(n, 'credit'), weight: 700)),
      ]),
      const SizedBox(height: 4),
      Prose('Read the full [selling rules](/legal/selling) and how [Tulio Protect](/legal/protect) works.', colour: c.muted),
    ]);
  }

  static String? _freeTime(Pricing p) {
    final (from, until) = (p.freeFrom, p.freeUntil);
    if (from == null || until == null || (!p.isFree && from.isBefore(DateTime.now()))) return null;
    return 'From ${bdTime(from)} to ${bdTime(until)}, Bangladesh time.';
  }

  /// One plan: its name, its price (null: free) and what is in it. The one with a price stands out.
  Widget _card(BuildContext context, String name, Cost? price, String note, List<String> includes, Widget action) => Container(
        foregroundDecoration: price == null ? null : BoxDecoration(borderRadius: BorderRadius.circular(cardRadius), border: Border.all(color: context.c.main, width: 2)),
        child: TulioCard(
          padding: const EdgeInsets.all(24),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(name, style: context.text(16, weight: 700)),
            const SizedBox(height: 4),
            price == null ? Text('Free', style: context.text(30, weight: 800)) : PriceTag(price, show: money, unit: 'a month', size: 30, weight: 800),
            const SizedBox(height: 8),
            Text(note, style: context.text(14, colour: context.c.ink2)),
            const SizedBox(height: 20),
            CheckList(includes),
            const SizedBox(height: 24),
            if (context.isMedium) const Spacer(),
            action,
          ]),
        ),
      );

  Widget _list(BuildContext context, List<(String, String?, Widget)> rows) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: context.c.line)),
        child: Column(children: [
          for (final (i, (name, where, price)) in rows.indexed)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 14),
              decoration: i == 0 ? null : BoxDecoration(border: Border(top: BorderSide(color: context.c.line))),
              child: Row(spacing: 16, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(name, style: context.text(16, weight: 600)),
                    if (where != null) Text(where, style: context.text(14, colour: context.c.muted)),
                  ]),
                ),
                ConstrainedBox(constraints: const BoxConstraints(maxWidth: 150), child: price),
              ]),
            ),
        ]),
      );
}
