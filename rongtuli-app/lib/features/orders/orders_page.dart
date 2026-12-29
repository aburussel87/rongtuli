import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/small_picture.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

/// Everything I bought.
class OrdersPage extends ConsumerWidget {
  const OrdersPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final orders = ref.watch(ordersProvider);
    final items = orders.value?.items ?? const <Order>[];
    return PageBody(
      onRefresh: () => ref.refresh(ordersProvider.future),
      slivers: [
        SliverToBoxAdapter(child: PageHeader(title: 'My orders', note: 'Everything you bought, and where it is now.', action: Button('Receipts', small: true, kind: Btn.soft, icon: const Ico(TIcons.receipt, size: 16), onTap: () => context.open('/receipts')))),
        if (items.isEmpty)
          SliverToBoxAdapter(
            child: Loaded(orders,
                loader: const Skeleton(Shape.rows),
                retry: () => ref.invalidate(ordersProvider),
                builder: (_) => Empty(title: 'No orders yet', body: 'Art you buy will show up here, from paying to having it.', action: Button('Explore art', onTap: () => context.open('/explore')))),
          )
        else
          SliverList.separated(itemCount: items.length, separatorBuilder: (_, _) => const SizedBox(height: 12), itemBuilder: (context, i) => _row(context, items[i])),
        LoadMore(list: orders.value, onMore: ref.read(ordersProvider.notifier).loadMore),
      ],
    );
  }

  Widget _row(BuildContext context, Order o) {
    final c = context.c;
    final wide = context.isWide;
    final shown = o.items.take(wide ? 3 : 1).toList();
    final pill = orderPill(o, selling: false);
    return Tap(
      label: 'Order ${o.code}: ${o.title}',
      radius: cardRadius,
      onTap: () => context.open('/orders/${o.id}'),
      child: TulioCard(
        padding: EdgeInsets.all(wide ? 16 : 12),
        child: Row(spacing: 16, children: [
          SizedBox(width: 64 + 40.0 * (shown.length - 1), height: 64, child: Stack(children: [for (final (i, item) in shown.indexed) Positioned(left: 40.0 * i, child: SmallPicture(item.imageUrl, ring: shown.length > 1))])),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(o.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
              Text('${o.code} · ${o.seller?.displayName ?? 'Artist'} · ${dateText(o.createdAt)}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.muted)),
              if (!wide) Padding(padding: const EdgeInsets.only(top: 6), child: Row(spacing: 10, children: [pill, Text(money(o.totalCents), style: context.text(14, weight: 600))])),
            ]),
          ),
          if (wide) ...[Text(money(o.totalCents), style: context.text(16, weight: 700)), pill],
        ]),
      ),
    );
  }
}
