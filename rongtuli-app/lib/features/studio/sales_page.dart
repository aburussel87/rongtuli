import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../orders/data.dart';
import 'data.dart';
import 'studio_body.dart';

/// Everything I sold.
class SalesPage extends ConsumerStatefulWidget {
  const SalesPage({super.key});

  @override
  ConsumerState<SalesPage> createState() => _SalesPageState();
}

class _SalesPageState extends ConsumerState<SalesPage> {
  final _text = TextEditingController();
  Timer? _typing;
  ({String status, String q}) _filter = (status: '', q: '');

  @override
  void dispose() {
    _typing?.cancel();
    _text.dispose();
    super.dispose();
  }

  void _search(String text) {
    _typing?.cancel();
    _typing = Timer(const Duration(milliseconds: 300), () => setState(() => _filter = (status: _filter.status, q: text.trim())));
  }

  @override
  Widget build(BuildContext context) {
    final provider = salesProvider(_filter);
    final list = ref.watch(provider);
    return StudioBody(
      title: 'Orders',
      onRefresh: () => ref.refresh(provider.future),
      slivers: [
        SliverToBoxAdapter(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Tabs<String>(
              tabs: const [
                TabItem('', 'All', TIcons.menu),
                TabItem('PAID', 'To ship', TIcons.box),
                TabItem('SHIPPED', 'Shipped', TIcons.truck),
                TabItem('DELIVERED', 'Delivered', TIcons.home),
                TabItem('COMPLETED', 'Confirmed', TIcons.wallet),
                TabItem('CANCELLED', 'Cancelled', TIcons.close),
              ],
              value: _filter.status,
              onChanged: (v) => setState(() => _filter = (status: v, q: _filter.q)),
            ),
            ConstrainedBox(constraints: const BoxConstraints(maxWidth: 384), child: TextBox(controller: _text, label: 'Search orders', hint: 'Search by order number or buyer', onChanged: _search)),
            const SizedBox(height: 16),
            Loaded(
              list,
              loader: const Skeleton(Shape.table),
              retry: () => ref.invalidate(provider),
              builder: (list) => list.items.isEmpty
                  ? const Empty(title: 'No orders here', body: 'Orders matching this filter will show up here.')
                  : Ledger(heads: const ['Order', 'Buyer', 'Date', 'You earn', 'Status'], lines: [
                      for (final Order o in list.items)
                        LedgerLine(
                          title: '${o.code} · ${o.items.firstOrNull?.title ?? 'Order'}',
                          under: o.under,
                          facts: [o.buyer?.displayName ?? '—', dateText(o.createdAt), money(o.payoutCents)],
                          state: orderPill(o, selling: true),
                          onTap: () => context.open('/studio/orders/${o.id}'),
                        ),
                    ]),
            ),
          ]),
        ),
        LoadMore(list: list.value, onMore: ref.read(provider.notifier).loadMore),
      ],
    );
  }
}
