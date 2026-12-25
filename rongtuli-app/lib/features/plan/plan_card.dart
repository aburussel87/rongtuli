import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/bd_time.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'check_list.dart';
import 'data.dart';

/// My artist plan: what it costs, until when it runs, and paying for it.
class PlanCard extends ConsumerStatefulWidget {
  const PlanCard({super.key});

  @override
  ConsumerState<PlanCard> createState() => _PlanCardState();
}

class _PlanCardState extends ConsumerState<PlanCard> with Acting {
  static const _pills = {
    'FREE': Pill('Free', tone: Tone.good),
    'ACTIVE': Pill('Active', tone: Tone.good),
    'GRACE': Pill('Payment due', tone: Tone.warn),
    'BASIC': Pill('You are on the free plan'),
  };

  static String _explain(Plan p) {
    final price = money(p.monthlyCents);
    return switch (p.status) {
      'FREE' => p.until != null ? 'Free until ${bdTime(p.until!)}. After that it is $price a month.' : 'Everything below is free right now. We will tell you well before that changes.',
      'ACTIVE' => p.cancelled ? 'Cancelled. You can keep selling until ${dateText(p.until)}.' : 'Paid until ${dateText(p.until)}. The next payment is $price.',
      'GRACE' => 'Your payment of $price was due on ${dateText(p.dueAt)}. Pay before ${dateText(p.until)} to keep selling.',
      _ => 'The free plan has room for ${p.freeArtworks} artworks, shown and for sale. You have ${p.artworks}${p.hidden > 0 ? ', of which ${p.hidden} hidden' : ''}. Pay for unlimited artworks, commissions and job applications.',
    };
  }

  Future<void> _step(String step, String done) => act(what: step, done: done, changes: ['plan', 'artworks'], () => ref.read(apiProvider).post<Json>('/plan/$step'));

  void _cancel(Plan p) => ask(
        context,
        title: 'Cancel your plan?',
        body: 'You can sell until ${dateText(p.until)}. Then you keep ${p.freeArtworks} artworks of your choice; the others are hidden, and commissions close. The month you paid for is not refunded.',
        no: 'Keep it',
        yes: 'Cancel plan',
        kind: Btn.danger,
        run: (_) => _step('cancel', 'Plan cancelled'),
      );

  @override
  Widget build(BuildContext context) => Loaded(ref.watch(planProvider), retry: () => ref.invalidate(planProvider), builder: (Plan p) {
        final c = context.c;
        return Panel(children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
            Expanded(child: Stacked(gap: 4, [Text('Artist plan', style: context.title(20)), PriceTag(p.price, show: money, unit: 'a month', size: context.isWide ? 30 : 26, weight: 800)])),
            _pills[p.status] ?? const SizedBox.shrink(),
          ]),
          Text(_explain(p), style: context.text(14, colour: c.ink2)),
          CheckList(included, columns: context.isWide ? 2 : 1),
          if (p.canPay || p.status == 'ACTIVE')
            Wrap(spacing: 8, runSpacing: 8, children: [
              if (p.canPay) Button('Pay ${money(p.monthlyCents)} for a month', busy: doing('pay'), onTap: () => _step('pay', 'Paid. Thank you!')),
              if (p.status == 'ACTIVE' && p.cancelled) Button('Keep my plan', kind: Btn.soft, busy: doing('resume'), onTap: () => _step('resume', 'Your plan goes on')),
              if (p.status == 'ACTIVE' && !p.cancelled) Button('Cancel plan', kind: Btn.ghost, onTap: () => _cancel(p)),
            ]),
          if (p.payments.isNotEmpty) More('Payments', children: [for (final x in p.payments) Fact('${dateText(x.from)} to ${dateText(x.to)}', money(x.amountCents))]),
        ]);
      });
}
