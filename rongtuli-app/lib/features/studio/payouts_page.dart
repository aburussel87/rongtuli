import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';
import 'studio_body.dart';

class PayoutsPage extends ConsumerWidget {
  const PayoutsPage({super.key});

  static const _pills = {'PENDING': Pill('On its way', tone: Tone.info), 'HELD': Pill('On hold', tone: Tone.warn), 'PAID': Pill('Paid', tone: Tone.good), 'CANCELLED': Pill('Cancelled')};

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final list = ref.watch(payoutsProvider);
    return StudioBody(
      title: 'Payouts',
      note: 'Buyers pay first and Tulio holds the money. It is released to you when the buyer confirms, or when they stay silent long enough. [How Tulio Protect works](/legal/protect)',
      onRefresh: () => ref.refresh(payoutsProvider.future),
      slivers: [
        SliverToBoxAdapter(child: Loaded(list, loader: const Skeleton.of([Shape.stats, Shape.table]), retry: () => ref.invalidate(payoutsProvider), builder: (Paged<Payout> list) => _payouts(context, list))),
        LoadMore(list: list.value, onMore: ref.read(payoutsProvider.notifier).loadMore),
      ],
    );
  }

  Widget _payouts(BuildContext context, Paged<Payout> list) {
    final totals = list.first['totals'] as Json;
    int total(String status) => totals[status] as int? ?? 0;
    return Stacked(gap: 24, [
      Grid(columns: context.isWide ? 3 : 1, gap: context.isWide ? 16 : 12, children: [
        Stat('Held by Tulio', money((list.first['heldCents'] as int? ?? 0) + total('HELD'))),
        Stat('On its way', money(total('PENDING'))),
        Stat('Paid to you', money(total('PAID'))),
      ]),
      if (list.items.isEmpty)
        const Empty(title: 'No payouts yet', body: 'When you make a sale or finish a commission, the payout appears here.')
      else
        Ledger(bold: 1, heads: const ['For', 'Fee', 'Amount', 'Date', 'Status'], lines: [
          for (final p in list.items)
            LedgerLine(
              title: p.description,
              facts: [p.feeCents > 0 ? '−${money(p.feeCents)}' : 'None', money(p.amountCents), dateText(p.at)],
              state: _pills[p.status] ?? Pill(p.status),
              onTap: p.path == null ? null : () => context.open(p.path!),
            ),
        ]),
    ]);
  }
}
