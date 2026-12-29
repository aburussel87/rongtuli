import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

const _icons = {'order': TIcons.box, 'commission': TIcons.brush, 'plan': TIcons.star, 'credits': TIcons.coins, 'promotion': TIcons.megaphone, 'transfer': TIcons.keyIcon};

/// Everything paid, sold or handed over, each with its receipt.
class ReceiptsPage extends ConsumerWidget {
  const ReceiptsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final list = ref.watch(receiptsProvider);
    final rows = list.value?.items ?? const <ReceiptRow>[];
    return PageBody(
      onRefresh: () => ref.refresh(receiptsProvider.future),
      slivers: [
        const SliverToBoxAdapter(child: PageHeader(title: 'Receipts', note: 'Every payment, sale and change of owner. Each receipt is made new when you open it.', icon: TIcons.receipt)),
        if (rows.isEmpty)
          SliverToBoxAdapter(
            child: Loaded(list, loader: const Skeleton(Shape.rows), retry: () => ref.invalidate(receiptsProvider), builder: (_) => const Empty(title: 'No receipts yet', body: 'When you pay for something or sell something, its receipt is here.')),
          )
        else
          SliverList.separated(itemCount: rows.length, separatorBuilder: (_, _) => const SizedBox(height: 12), itemBuilder: (context, i) => _row(context, rows[i])),
        LoadMore(list: list.value, onMore: ref.read(receiptsProvider.notifier).loadMore),
      ],
    );
  }

  Widget _row(BuildContext context, ReceiptRow r) {
    final c = context.c;
    return Tap(
      label: 'Receipt: ${r.title}',
      radius: cardRadius,
      onTap: () => context.open('/receipts/${r.kind}/${r.id}'),
      child: TulioCard(
        padding: const EdgeInsets.all(16),
        child: Row(spacing: 16, children: [
          Container(width: 40, height: 40, alignment: Alignment.center, decoration: BoxDecoration(color: c.primarySoft, borderRadius: BorderRadius.circular(16)), child: Ico(_icons[r.kind] ?? TIcons.receipt, size: 20, colour: c.primaryText)),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(r.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
              Text(dateText(r.at), style: context.text(14, colour: c.muted)),
            ]),
          ),
          if (r.amountCents != null) Text('${r.incoming ? '+' : ''}${money(r.amountCents)}', style: context.text(16, weight: 700, colour: r.incoming ? c.goodText : c.ink)),
        ]),
      ),
    );
  }
}
